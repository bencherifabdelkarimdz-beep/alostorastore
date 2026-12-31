using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.Win32;
using System.Security.Principal;

namespace Alostora {
 internal sealed class LicenseState {
  readonly string folder, device, trialPath, licensePath;
  const string RegPath=@"Software\ALOSTORA\FlexyProRc";
  static readonly byte[] Entropy=Encoding.UTF8.GetBytes("ALOSTORA-GSM-PRO-v1-trial");
  public string Device {get{return device;}}
  public string LastStatus {get;private set;}
  public LicenseState(string folder) {
   this.folder=folder;Directory.CreateDirectory(folder);trialPath=Path.Combine(folder,"trial.bin");licensePath=Path.Combine(folder,"license.txt");
   string id=null;
   try{using(var k=RegistryKey.OpenBaseKey(RegistryHive.LocalMachine,RegistryView.Registry64).OpenSubKey(@"SOFTWARE\Microsoft\Cryptography")){if(k!=null)id=k.GetValue("MachineGuid") as string;}}catch{}
   if(String.IsNullOrEmpty(id)){using(var k=Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Cryptography")){if(k!=null)id=k.GetValue("MachineGuid") as string;}}
   if(String.IsNullOrWhiteSpace(id))throw new InvalidOperationException("Windows device identity not available.");
   using(var sha=SHA256.Create())device=BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes("ALOSTORA-GSM-PRO|"+id.Trim().ToLowerInvariant()))).Replace("-","").ToLowerInvariant();
  }
  static byte[] Unb64(string s) {s=s.Replace('-','+').Replace('_','/');while(s.Length%4!=0)s+="=";return Convert.FromBase64String(s);}
  public static bool Verify(string code,string device,DateTime now,out DateTime until) {
   until=DateTime.MinValue;
   try{
    if(String.IsNullOrEmpty(code)||code.Length>2048)return false;
    var parts=code.Trim().Split('.');if(parts.Length!=2)return false;
    byte[] data=Unb64(parts[0]), sig=Unb64(parts[1]);
    var fields=Encoding.UTF8.GetString(data).Split('|');
    if(fields.Length!=3||fields[0]!="ALOSTORA-GSM-PRO"||!Regex.IsMatch(fields[1],@"^[a-f0-9]{64}$")||fields[1]!=device)return false;
    if(!DateTime.TryParseExact(fields[2],"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out until))return false;
    if(now.Date>until.Date)return false;
    using(var rsa=new RSACryptoServiceProvider(2048,new CspParameters(24))){
      rsa.PersistKeyInCsp=false;rsa.FromXmlString(ProductKey.Xml);
      return rsa.VerifyData(data,CryptoConfig.MapNameToOID("SHA256"),sig);
    }
   }catch{return false;}
  }
  void Atomic(string path,byte[] bytes) {
   string next=path+"."+Guid.NewGuid().ToString("N")+".tmp";
   try{using(var s=new FileStream(next,FileMode.CreateNew,FileAccess.Write,FileShare.None)){s.Write(bytes,0,bytes.Length);s.Flush(true);}
    if(File.Exists(path))File.Replace(next,path,null);else File.Move(next,path);
   }finally{if(File.Exists(next))File.Delete(next);}
  }
  DateTime ParseUTC(string s){return DateTime.ParseExact(s,"o",CultureInfo.InvariantCulture,DateTimeStyles.RoundtripKind).ToUniversalTime();}
  bool Trial(DateTime now) {
   byte[] disk=File.Exists(trialPath)?File.ReadAllBytes(trialPath):null, reg=null;
   using(var k=Registry.CurrentUser.OpenSubKey(RegPath)){if(k!=null)reg=k.GetValue("Trial") as byte[];}
   DateTime start=now,last=now;
   bool found=false;
   foreach(byte[] blob in new[]{disk,reg}){
    if(blob==null)continue;
    var text=Encoding.UTF8.GetString(ProtectedData.Unprotect(blob,Entropy,DataProtectionScope.CurrentUser)).Split('|');
    if(text.Length!=3||text[0]!=device)throw new InvalidDataException("Invalid trial state.");
    DateTime s=ParseUTC(text[1]),l=ParseUTC(text[2]);
    if(!found||s<start)start=s;if(!found||l>last)last=l;found=true;
   }
   if(now<last.AddMinutes(-5)||now<start.AddMinutes(-5)){LastStatus="CLOCK";return false;}
   if(now>last)last=now;
   byte[] bytes=ProtectedData.Protect(Encoding.UTF8.GetBytes(device+"|"+start.ToString("o")+"|"+last.ToString("o")),Entropy,DataProtectionScope.CurrentUser);
   Atomic(trialPath,bytes);using(var k=Registry.CurrentUser.CreateSubKey(RegPath))k.SetValue("Trial",bytes,RegistryValueKind.Binary);
   if(now>=start.AddHours(48)){LastStatus="EXPIRED";return false;}
   LastStatus="TRIAL "+Math.Max(0,(int)Math.Ceiling((start.AddHours(48)-now).TotalHours))+"h";return true;
  }
  public bool Allowed() {
   try{
    DateTime until;
    if(File.Exists(licensePath)&&Verify(File.ReadAllText(licensePath),device,DateTime.UtcNow,out until)){LastStatus="PRO "+until.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);return true;}
    return Trial(DateTime.UtcNow);
   }catch{LastStatus="CHECK";return false;}
  }
  public bool Activate(string code) {
   DateTime until;if(!Verify(code,device,DateTime.UtcNow,out until))return false;
   Atomic(licensePath,Encoding.UTF8.GetBytes(code.Trim()));LastStatus="PRO "+until.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);return true;
  }
  public static void SelfTest(){
   DateTime date;string testDevice=new string('0',64);
   if(!Verify(ProductKey.TestFixture,testDevice,new DateTime(2026,12,31),out date))throw new Exception("RSA valid fixture");
   if(Verify(ProductKey.TestFixture,new string('1',64),new DateTime(2026,12,31),out date))throw new Exception("RSA wrong device");
   if(Verify(ProductKey.TestFixture,testDevice,new DateTime(2099,1,2),out date))throw new Exception("RSA expiration");
   var parts=ProductKey.TestFixture.Split('.');string signature=parts[1];char first=signature[0]=='A'?'B':'A';
   if(Verify(parts[0]+"."+first+signature.Substring(1),testDevice,new DateTime(2026,12,31),out date))throw new Exception("RSA tamper");
  }
 }
}
