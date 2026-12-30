from pathlib import Path
import struct, subprocess, hashlib
root=Path(__file__).resolve().parent
out=root.parent
def u16(s): return (s+'\0').encode('utf-16le')
strings=dict(env_local='LOCALAPPDATA',suffix_brand=r'\ALOSTORA TECHNOLOGIE',suffix_app=r'\GSM FLEXY PRO Trial',suffix_file=r'\ALOSTORA_GSM_FLEXY_PRO_Trial.html',suffix_shortcut=r'\ALOSTORA GSM FLEXY PRO - Trial.url',crlf='\r\n',verb_open='open',caption='ALOSTORA GSM FLEXY PRO - Retail Trial',fail_msg='Installation failed. Try the ZIP package, or contact support: 0655 24 83 01.',launch_msg='Installed in LocalAppData. Could not open the browser. Open the desktop shortcut or use the ZIP package.')
(root/'strings.inc').write_text('\n'.join(f'{k}: .byte '+','.join(map(str,u16(v))) for k,v in strings.items())+'\n')
(root/'shortcut-prefix.bin').write_bytes(('\ufeff[InternetShortcut]\r\nURL=\0').encode('utf-16le'))
imports={'KERNEL32.dll':['GetEnvironmentVariableW','CreateDirectoryW','CreateFileW','WriteFile','CloseHandle','ExitProcess'],'SHELL32.dll':['SHGetFolderPathW','ShellExecuteW'],'SHLWAPI.dll':['UrlCreateFromPathW'],'USER32.dll':['MessageBoxW']}
lines=['.globl import_start','import_start:']
# All label differences are within the same assembler section.
for i,(dll,funcs) in enumerate(imports.items()):
    lines.extend([f'.long ilt_{i}-entry+0x1000, 0, 0, dll_{i}-entry+0x1000, iat_{i}-entry+0x1000'])
lines+=['.zero 20','.globl import_end','import_end:','.balign 8']
for i,(dll,funcs) in enumerate(imports.items()):
    lines.append(f'ilt_{i}:')
    lines.extend(f'.quad name_{f}-entry+0x1000' for f in funcs)
    lines.append('.quad 0')
lines+=['.globl iat_start','iat_start:']
for i,(dll,funcs) in enumerate(imports.items()):
    lines.append(f'iat_{i}:')
    lines.extend(f'iat_{f}: .quad name_{f}-entry+0x1000' for f in funcs)
    lines.append('.quad 0')
lines+=['.globl iat_end','iat_end:']
for i,(dll,funcs) in enumerate(imports.items()):
    lines.append(f'dll_{i}: .asciz "{dll}"')
    for f in funcs: lines+=['.balign 2',f'name_{f}: .short 0',f'.asciz "{f}"']
lines += ['.balign 4','.globl reloc_start','reloc_start:','.long 0x1000, 12','.short 0, 0','.globl reloc_end','reloc_end:']
(root/'imports.inc').write_text('\n'.join(lines)+'\n')
subprocess.run(['as','--64','-o','setup.o','setup.s'],cwd=root,check=True)
subprocess.run(['objcopy','-O','binary','--only-section=.text','setup.o','setup.bin'],cwd=root,check=True)
# Require no unresolved relocations: all addresses PIC and assembler-resolved.
rels=subprocess.check_output(['objdump','-r','setup.o'],cwd=root,text=True)
assert 'R_X86_64' not in rels,rels
symbols={}
for l in subprocess.check_output(['nm','-n','setup.o'],cwd=root,text=True).splitlines():
    x=l.split()
    if len(x)==3: symbols[x[2]]=int(x[0],16)
b=(root/'setup.bin').read_bytes()
cut=symbols['data_start']; assert cut%4096==0 and symbols['entry']==0
sections=[(b'.text',0x1000,b[:cut],0x60000020),(b'.idata',0x1000+cut,b[cut:],0xC0000040)]
align=lambda x,n:(x+n-1)//n*n
rawptr=0x400
sec_headers=b''
for name,rva,data,flags in sections:
    rawsize=align(len(data),512)
    sec_headers+=struct.pack('<8sIIIIIIHHI',name,len(data),rva,rawsize,rawptr,0,0,0,0,flags)
    rawptr+=rawsize
# PE32+ header: x64, GUI subsystem, ASLR and DEP, minimum version NT6.1.
# Code is position-independent, no absolute virtual addresses requiring relocations.
opt=bytearray(0xF0)
def put(fmt,off,*a):struct.pack_into('<'+fmt,opt,off,*a)
put('HBB',0,0x20b,1,0)
put('III',4,align(len(sections[0][2]),512),align(len(sections[1][2]),512),0)
put('IIQ',16,0x1000,0x1000,0x140000000)
put('II',32,4096,512)
put('HHHHHH',40,6,1,1,0,6,1)
put('I',56,align(sections[-1][1]+len(sections[-1][2]),4096))
put('I',60,0x400)
put('HH',68,2,0x8160) # GUI, high-entropy ASLR, dynamicbase, NX, terminal aware
put('QQQQII',72,0x100000,0x1000,0x100000,0x1000,0,16)
put('II',112+8,0x1000+symbols['import_start'],symbols['import_end']-symbols['import_start'])
put('II',112+5*8,0x1000+symbols['reloc_start'],symbols['reloc_end']-symbols['reloc_start'])
put('II',112+12*8,0x1000+symbols['iat_start'],symbols['iat_end']-symbols['iat_start'])
dos=bytearray(0x80);dos[:2]=b'MZ';struct.pack_into('<I',dos,0x3c,0x80)
coff=struct.pack('<HHIIIHH',0x8664,len(sections),0,0,0,len(opt),0x22)
image=bytes(dos)+b'PE\0\0'+coff+bytes(opt)+sec_headers
assert len(image)<=0x400
image=image.ljust(0x400,b'\0')
for name,rva,data,flags in sections: image+=data.ljust(align(len(data),512),b'\0')
exe=out/'ALOSTORA_GSM_FLEXY_PRO_Retail_Trial_Setup_x64.exe'
exe.write_bytes(image)
assert image[0x400+symbols['payload']:0x400+symbols['payload_end']]==(out/'ALOSTORA_GSM_FLEXY_PRO_Retail_Trial.html').read_bytes()
print(exe.name,len(image),'sha256',hashlib.sha256(image).hexdigest())
