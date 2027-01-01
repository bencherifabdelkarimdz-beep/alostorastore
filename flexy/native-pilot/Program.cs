using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace Alostora {
 static class Program {
  [STAThread] static void Main(string[] args) {
   if(args.Length>0&&args[0]=="--self-test"){
    string report=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"self-test-result.txt");
    try{Rules.SelfTest();LicenseState.SelfTest();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);MainForm.QuickAccessSelfTest();File.WriteAllText(report,"PASS: number normalization, operator/network identity, signal, UCS2, transfer validation, persistence and RSA license checks.\r\nPASS: quick-access toolbar, navigation shortcuts, day/night persistence, legacy XML compatibility, and no direct charging shortcut.");Environment.Exit(0);}
    catch(Exception ex){try{File.WriteAllText(report,ex.ToString());}catch{}Environment.Exit(1);}return;
   }
   bool first;using(var mutex=new Mutex(true,@"Local\ALOSTORA_FLEXY_NATIVE_PILOT",out first)){
    if(!first){MessageBox.Show("ALOSTORA GSM FLEXY PRO is already open.");return;}
    Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
    try{Application.Run(new MainForm(new Repository(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ALOSTORA","FlexyNativePilot"))));}
    catch(Exception e){MessageBox.Show("ALOSTORA: "+e.Message,"Error",MessageBoxButtons.OK,MessageBoxIcon.Error);}
   }
  }
 }
 class Palette {
  public Color Bg, Side, Surface, Field, Line, Accent, Text, Muted;
  static Color H(string s){return ColorTranslator.FromHtml(s);}
  public Palette(string bg,string side,string surface,string field,string line,string accent,string text="#EAF3FC",string muted="#9CB4C7"){Bg=H(bg);Side=H(side);Surface=H(surface);Field=H(field);Line=H(line);Accent=H(accent);Text=H(text);Muted=H(muted);}
  public const string Day="Daylight";
  public static readonly string[] Names={"Neon","Obsidian","Midnight","Graphite","Deep Emerald","Imperial Violet","Dark Sapphire",Day};
  public static bool IsNight(string name){return Names.Contains(name)&&name!=Day;}
  public static string SafeDark(string name){return IsNight(name)?name:"Neon";}
  public static Palette Get(string name){
   switch(name){
    case Day:return new Palette("#EEF3F8","#DBE6F0","#FFFFFF","#F8FAFD","#C3D3E1","#075F70","#172E42","#405C70");
    case "Obsidian":return new Palette("#050608","#0B0D10","#11151A","#0A0C0F","#27343A","#00F0CF");
    case "Midnight":return new Palette("#020611","#061022","#09182C","#050D19","#1B3C5B","#38CFFD");
    case "Graphite":return new Palette("#08090C","#101114","#1A1B21","#0F1014","#3A3F4A","#D1E5E9");
    case "Deep Emerald":return new Palette("#030D0C","#061512","#09211C","#051511","#1A4D43","#23E3AD");
    case "Imperial Violet":return new Palette("#090611","#130D20","#1A142B","#100B1B","#523A79","#B69AFC");
    case "Dark Sapphire":return new Palette("#040914","#0A1222","#101F3A","#091325","#294D83","#65A9FF");
    default:return new Palette("#041221","#071A2B","#0A2235","#0B2536","#19546D","#00E9E5");
   }
  }
 }
 class NeonButton:Button {
  bool hovered,pressed;
  public bool Primary;
  public NeonButton(){SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.ResizeRedraw,true);UseVisualStyleBackColor=false;}
  protected override void OnMouseEnter(EventArgs e){hovered=true;Invalidate();base.OnMouseEnter(e);}
  protected override void OnMouseLeave(EventArgs e){hovered=false;pressed=false;Invalidate();base.OnMouseLeave(e);}
  protected override void OnMouseDown(MouseEventArgs e){pressed=true;Invalidate();base.OnMouseDown(e);}
  protected override void OnMouseUp(MouseEventArgs e){pressed=false;Invalidate();base.OnMouseUp(e);}
  protected override void OnGotFocus(EventArgs e){base.OnGotFocus(e);Invalidate();}
  protected override void OnLostFocus(EventArgs e){base.OnLostFocus(e);Invalidate();}
  public static GraphicsPath Round(RectangleF r,float radius){var path=new GraphicsPath();float d=Math.Min(radius*2,Math.Min(r.Width,r.Height));if(d<=0){path.AddRectangle(r);return path;}path.AddArc(r.X,r.Y,d,d,180,90);path.AddArc(r.Right-d,r.Y,d,d,270,90);path.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);path.AddArc(r.X,r.Bottom-d,d,d,90,90);path.CloseFigure();return path;}
  protected override void OnPaint(PaintEventArgs e){
   var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;g.Clear(Parent==null?BackColor:Parent.BackColor);
   if(Width<5||Height<5)return;var rect=new RectangleF(1,1,Width-3,Height-4);
   Color top=Primary?ControlPaint.Light(BackColor,.35f):BackColor;
   Color bottom=Primary?ControlPaint.Dark(BackColor,.06f):ControlPaint.Dark(BackColor,.13f);
   if(hovered)top=ControlPaint.Light(top,.15f);if(pressed)bottom=ControlPaint.Dark(bottom,.2f);
   if(!Enabled){top=ControlPaint.Dark(top,.35f);bottom=ControlPaint.Dark(bottom,.35f);}
   using(var path=Round(rect,10))using(var grad=new LinearGradientBrush(rect,top,bottom,LinearGradientMode.Vertical))using(var pen=new Pen(FlatAppearance.BorderColor,Math.Max(1,FlatAppearance.BorderSize))){
    g.FillPath(grad,path);g.DrawPath(pen,path);
   }
   var textRect=new Rectangle(Padding.Left+7,0,Math.Max(1,Width-Padding.Horizontal-14),Height);
   var flags=TextFormatFlags.VerticalCenter|TextFormatFlags.EndEllipsis|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix;
   flags|=TextAlign==ContentAlignment.MiddleLeft?TextFormatFlags.Left:TextFormatFlags.HorizontalCenter;
   TextRenderer.DrawText(g,Text,Font,textRect,Enabled?ForeColor:SystemColors.GrayText,flags);
   if(Focused&&ShowFocusCues)ControlPaint.DrawFocusRectangle(g,new Rectangle(5,5,Math.Max(1,Width-10),Math.Max(1,Height-10)),ForeColor,BackColor);
  }
 }
 class CardPanel:Panel {
  readonly Palette p;
  public CardPanel(Palette palette){p=palette;BackColor=p.Surface;BorderStyle=BorderStyle.FixedSingle;Padding=new Padding(15);DoubleBuffered=true;}
  protected override void OnPaint(PaintEventArgs e){base.OnPaint(e);using(var pen=new Pen(p.Line))e.Graphics.DrawRectangle(pen,0,0,Math.Max(0,Width-1),Math.Max(0,Height-1));}
 }
 class MainForm:Form {
  readonly Repository repo; readonly LicenseState license; readonly System.Windows.Forms.Timer portWatch=new System.Windows.Forms.Timer(); Data D {get{return repo.Db;}}
  Palette p; TableLayoutPanel root,head,quickBar,body; Panel page; FlowLayoutPanel nav; Label licenseStatus;
  const string OfficialStore="https://bencherifabdelkarimdz-beep.github.io/alostorastore/";
  ComboBox languages,themes,ports; Label modemStatus,carrierHint; TextBox phone,amount; Button send,probe,scan,balance;
  readonly Dictionary<string,Button> carrierButtons=new Dictionary<string,Button>();
  List<PortInfo> discovered=new List<PortInfo>(); PortInfo verified;
  string active="flexy",carrier="Ooredoo",phoneValue="",amountValue="100",portValue="";
  bool busy, building; DataGridView recent,ledgerGrid;
  public MainForm(Repository r){
   repo=r;license=new LicenseState(repo.Folder);license.Allowed();Text="ALOSTORA GSM FLEXY PRO — Field RC 1.1";StartPosition=FormStartPosition.CenterScreen;MinimumSize=new Size(1050,670);Size=new Size(1350,820);Font=new Font("Segoe UI",11);AutoScaleMode=AutoScaleMode.Dpi;
   FormClosing+=(s,e)=>{if(busy){e.Cancel=true;MessageBox.Show(T("Une opération est en cours.","عملية قيد التنفيذ.","An operation is running."));}};
   Shown+=(s,e)=>{RefreshPorts();portWatch.Interval=4000;portWatch.Tick+=(a,b)=>{if(busy||active!="flexy")return;try{var current=System.IO.Ports.SerialPort.GetPortNames().Where(Rules.ValidPort).OrderBy(x=>x).ToArray();if(!current.SequenceEqual(discovered.Select(x=>x.Port).OrderBy(x=>x),StringComparer.OrdinalIgnoreCase))RefreshPorts();}catch{}};portWatch.Start();};FormClosed+=(s,e)=>{portWatch.Stop();portWatch.Dispose();};BuildShell();
  }
  string T(string fr,string ar,string en){return D.Language=="ar"?ar:D.Language=="en"?en:fr;}
  bool Arabic {get{return D.Language=="ar";}}
  Label L(string text,int font=12,bool bold=false,Color? color=null) {
   return new Label{Text=text,Font=new Font("Segoe UI",font,bold?FontStyle.Bold:FontStyle.Regular),ForeColor=color??p.Text,BackColor=Color.Transparent,AutoSize=false,Dock=DockStyle.Fill,TextAlign=Arabic?ContentAlignment.MiddleRight:ContentAlignment.MiddleLeft};
  }
  Button B(string text,Action cb,bool primary=false,int size=12) {
   var b=new NeonButton{Primary=primary,Text=text,Font=new Font("Segoe UI",size,FontStyle.Bold),ForeColor=primary?p.Bg:p.Text,BackColor=primary?p.Accent:p.Field,FlatStyle=FlatStyle.Flat,Height=45,Margin=new Padding(4),Cursor=Cursors.Hand,TextAlign=ContentAlignment.MiddleCenter};
   b.FlatAppearance.BorderColor=primary?p.Accent:p.Line;b.FlatAppearance.BorderSize=1;b.FlatAppearance.MouseOverBackColor=primary?Color.White:p.Surface;b.Click+=(s,e)=>cb();return b;
  }
  TextBox Input(string value="",int size=14) {
   return new TextBox{Text=value,Font=new Font("Segoe UI",size),BackColor=p.Field,ForeColor=p.Text,BorderStyle=BorderStyle.FixedSingle,TextAlign=HorizontalAlignment.Center,Dock=DockStyle.Fill,Margin=new Padding(3,8,3,8)};
  }
  ComboBox Combo(IEnumerable<string> values,string chosen=null) {
   var c=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList,FlatStyle=FlatStyle.Flat,BackColor=p.Field,ForeColor=p.Text,Font=new Font("Segoe UI",10),Dock=DockStyle.Fill,Margin=new Padding(5,8,5,5)};
   c.Items.AddRange(values.Cast<object>().ToArray());if(chosen!=null&&c.Items.Contains(chosen))c.SelectedItem=chosen;else if(c.Items.Count>0)c.SelectedIndex=0;return c;
  }
  TableLayoutPanel Table(int cols,int rows) {var t=new TableLayoutPanel{ColumnCount=cols,RowCount=rows,Dock=DockStyle.Fill,Padding=new Padding(0),Margin=new Padding(0),BackColor=Color.Transparent};return t;}
  void R(TableLayoutPanel t,float h){t.RowStyles.Add(new RowStyle(SizeType.Absolute,h));}
  void RP(TableLayoutPanel t,float h=100){t.RowStyles.Add(new RowStyle(SizeType.Percent,h));}
  void C(TableLayoutPanel t,float w){t.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute,w));}
  void CP(TableLayoutPanel t,float w){t.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,w));}
  void Add(TableLayoutPanel t,Control ctl,int x,int y){ctl.Dock=DockStyle.Fill;t.Controls.Add(ctl,x,y);}
  void Msg(string s){MessageBox.Show(this,s,"ALOSTORA GSM FLEXY PRO",MessageBoxButtons.OK,MessageBoxIcon.Information);}
  bool Ask(string text){return MessageBox.Show(this,text,"ALOSTORA GSM FLEXY PRO",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)==DialogResult.Yes;}
  void Safe(Action a){try{a();}catch(Exception e){Msg(e.Message);}}
  void Remember(){if(phone!=null&&!phone.IsDisposed)phoneValue=phone.Text;if(amount!=null&&!amount.IsDisposed)amountValue=amount.Text;if(ports!=null&&!ports.IsDisposed&&ports.SelectedItem!=null)portValue=ports.SelectedItem.ToString();}
  void Save(){repo.Save();}
  void BuildShell(){
   Remember();building=true;if(!Palette.Names.Contains(D.Theme))D.Theme="Neon";p=Palette.Get(D.Theme);SuspendLayout();var old=Controls.Cast<Control>().ToArray();Controls.Clear();foreach(var c in old)c.Dispose();
   BackColor=p.Bg;root=Table(1,4);CP(root,100);R(root,77);R(root,53);RP(root);R(root,38);Controls.Add(root);
   head=Table(5,1);head.BackColor=p.Side;CP(head,100);C(head,260);C(head,125);C(head,145);C(head,16);RP(head);
   var logo=L("◆  ALOSTORA GSM FLEXY PRO",21,true,p.Accent);logo.TextAlign=ContentAlignment.MiddleLeft;logo.Padding=new Padding(17,0,0,0);Add(head,logo,0,0);
   var stamp=new Label{Text=T("Programmé par le professeur\nAbdelkarim Bencherif","برمجة الأستاذ\nبن شريف عبد الكريم","Developed by Prof.\nAbdelkarim Bencherif"),ForeColor=Color.FromArgb(255,100,103),BackColor=Color.FromArgb(38,12,20),Font=new Font("Segoe UI",10,FontStyle.Bold),TextAlign=ContentAlignment.MiddleCenter,BorderStyle=BorderStyle.FixedSingle,Margin=new Padding(7,12,9,12),Dock=DockStyle.Fill};stamp.Paint+=(a,e)=>{using(var red=new Pen(Color.FromArgb(230,62,62),2))e.Graphics.DrawRectangle(red,1,1,stamp.Width-3,stamp.Height-3);};Add(head,stamp,1,0);
   languages=Combo(new[]{"Français","العربية","English"},D.Language=="ar"?"العربية":D.Language=="en"?"English":"Français");Add(head,languages,2,0);
   themes=Combo(Palette.Names,D.Theme);Add(head,themes,3,0);
   languages.SelectedIndexChanged+=(s,e)=>{if(building)return;D.Language=languages.SelectedIndex==1?"ar":languages.SelectedIndex==2?"en":"fr";Safe(Save);BuildShell();};
   themes.SelectedIndexChanged+=(s,e)=>{if(building||themes.SelectedItem==null)return;Safe(()=>SetTheme(themes.SelectedItem.ToString()));};
   Add(root,head,0,0);
   quickBar=Table(5,1);quickBar.BackColor=p.Side;quickBar.Padding=new Padding(12,1,12,1);for(int i=0;i<5;i++)CP(quickBar,20);RP(quickBar);
   Quick("activation",T("Activer PRO · F8","تفعيل PRO · F8","Activate PRO · F8"),Activation,0,true);
   Quick("store",T("Boutique officielle · F10","المتجر الرسمي · F10","Official store · F10"),OpenStore,1);
   Quick("theme",T("Thèmes · F9","تغيير الثيم · F9","Themes · F9"),ChooseTheme,2);
   Quick("mode",D.Theme==Palette.Day?T("Mode nuit · F11","الوضع الليلي · F11","Night mode · F11"):T("Mode jour · F11","الوضع النهاري · F11","Day mode · F11"),ToggleNight,3);
   Quick("shortcuts",T("Raccourcis · F1","الاختصارات · F1","Shortcuts · F1"),Shortcuts,4);
   Add(root,quickBar,0,1);
   body=Table(2,1);C(body,216);CP(body,100);RP(body);
   nav=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true,Padding=new Padding(8,20,8,10),BackColor=p.Side};
   AddNav("dashboard","◉  "+T("Tableau de bord","لوحة القيادة","Dashboard"));AddNav("flexy","↔  Flexy");AddNav("clients","◉  "+T("Clients","الزبائن","Customers"));AddNav("stock","□  "+T("Stock","المخزون","Stock"));AddNav("sales","▣  "+T("Caisse","نقطة البيع","Sales"));AddNav("repairs","⌁  "+T("Réparation","الصيانة","Repairs"));AddNav("history","≡  "+T("Historique","سجل العمليات","History"));AddNav("settings","⚙  "+T("Paramètres","الإعدادات","Settings"));
   Add(body,nav,0,0);page=new Panel{Dock=DockStyle.Fill,Padding=new Padding(20,18,20,14),BackColor=p.Bg};Add(body,page,1,0);Add(root,body,0,2);
   var footer=Table(2,1);CP(footer,100);C(footer,270);RP(footer);footer.BackColor=p.Side;
   licenseStatus=L("",9,false,p.Muted);licenseStatus.Padding=new Padding(12,0,0,0);RefreshLicenseStatus();Add(footer,licenseStatus,0,0);
   var contact=B("WhatsApp  0655 24 83 01",()=>Safe(()=>Process.Start("https://wa.me/213655248301")),false,9);Add(footer,contact,1,0);Add(root,footer,0,3);
   ShowPage(active);building=false;ResumeLayout(true);
  }
  void Quick(string tag,string title,Action action,int col,bool primary=false){var b=B(title,()=>{if(!busy)Safe(action);},primary,11);b.Tag=tag;b.AccessibleName=title;Add(quickBar,b,col,0);}
  void RefreshLicenseStatus(){if(licenseStatus!=null&&!licenseStatus.IsDisposed)licenseStatus.Text=T("RC 1.1 · Aucun transfert n’est confirmé automatiquement","نسخة ميدانية 1.1 · لا تأكيد تلقائي للشحن","FIELD RC 1.1 · No automatic confirmation")+" · "+license.LastStatus;}
  void OpenStore(){Safe(()=>Process.Start(new ProcessStartInfo(OfficialStore){UseShellExecute=true}));}
  void SetTheme(string name){
   if(!Palette.Names.Contains(name)||busy)return;
   string old=D.Theme,oldDark=D.LastDarkTheme;
   if(Palette.IsNight(old))D.LastDarkTheme=old;
   if(Palette.IsNight(name))D.LastDarkTheme=name;
   D.Theme=name;
   try{Save();}catch{D.Theme=old;D.LastDarkTheme=oldDark;BuildShell();throw;}
   BuildShell();
  }
  void ToggleNight(){SetTheme(D.Theme==Palette.Day?Palette.SafeDark(D.LastDarkTheme):Palette.Day);}
  void ChooseTheme(){
   using(var dlg=new Form{Text=T("Choisir un thème","اختر الثيم","Choose a theme"),StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false,ShowInTaskbar=false,ClientSize=new Size(520,170),BackColor=p.Bg,Font=Font}){
    var t=Table(1,3);t.Padding=new Padding(12);CP(t,100);R(t,38);R(t,48);RP(t);dlg.Controls.Add(t);
    Add(t,L(T("7 thèmes sombres + mode jour","سبعة ثيمات داكنة + الوضع النهاري","7 dark themes + day mode"),12,true),0,0);var combo=Combo(Palette.Names,D.Theme);Add(t,combo,0,1);
    Add(t,B(T("Appliquer","تطبيق","Apply"),()=>{dlg.DialogResult=DialogResult.OK;dlg.Close();},true),0,2);
    if(dlg.ShowDialog(this)==DialogResult.OK&&combo.SelectedItem!=null)SetTheme(combo.SelectedItem.ToString());
   }
  }
  void Shortcuts(){Msg(T("F1 · Raccourcis\nF2 · Flexy\nF3 · Clients\nF4 · Stock\nF5 · Détecter modem\nF6 · Caisse\nF7 · Historique\nF8 · Activation\nF9 · Thèmes\nF10 · Boutique\nF11 · Jour/Nuit\nF12 · Paramètres\nCtrl+B · Sauvegarde\nAucun raccourci d’envoi réel.","F1 · الاختصارات\nF2 · الشحن\nF3 · الزبائن\nF4 · المخزون\nF5 · كشف المودام\nF6 · نقطة البيع\nF7 · سجل العمليات\nF8 · التفعيل\nF9 · الثيمات\nF10 · المتجر\nF11 · نهاري/ليلي\nF12 · الإعدادات\nCtrl+B · النسخ الاحتياطي\nلا اختصار لإرسال الرصيد الحقيقي.","F1 · Shortcuts\nF2 · Flexy\nF3 · Customers\nF4 · Stock\nF5 · Detect modem\nF6 · Sales\nF7 · History\nF8 · Activation\nF9 · Themes\nF10 · Store\nF11 · Day/Night\nF12 · Settings\nCtrl+B · Backup\nNo direct real transfer shortcut."));}
  static string Shortcut(Keys key){switch(key){case Keys.F1:return "shortcuts";case Keys.F2:return "flexy";case Keys.F3:return "clients";case Keys.F4:return "stock";case Keys.F5:return "detect";case Keys.F6:return "sales";case Keys.F7:return "history";case Keys.F8:return "activation";case Keys.F9:return "theme";case Keys.F10:return "store";case Keys.F11:return "mode";case Keys.F12:return "settings";case Keys.Control|Keys.B:return "backup";default:return "";}}
  protected override bool ProcessCmdKey(ref Message msg,Keys keyData){
   string k=Shortcut(keyData);if(k=="")return base.ProcessCmdKey(ref msg,keyData);if(busy||building)return true;
   Safe(()=>{switch(k){case "shortcuts":Shortcuts();break;case "activation":Activation();break;case "store":OpenStore();break;case "theme":ChooseTheme();break;case "mode":ToggleNight();break;case "backup":Backup();break;case "detect":ShowPage("flexy");RefreshPorts();break;default:ShowPage(k);break;}});return true;
  }
  void AddNav(string key,string text){var b=B(text,()=>{Remember();active=key;ShowPage(key);});b.Width=192;b.Height=51;b.TextAlign=ContentAlignment.MiddleLeft;b.Padding=new Padding(10,0,0,0);b.Tag=key;nav.Controls.Add(b);}
  void ShowPage(string key){
   Remember();active=key;foreach(Button b in nav.Controls.OfType<Button>()){bool selected=(string)b.Tag==key;b.BackColor=selected?p.Line:p.Side;b.ForeColor=selected?p.Accent:p.Text;b.FlatAppearance.BorderColor=selected?p.Accent:p.Side;}
   var old=page.Controls.Cast<Control>().ToArray();page.Controls.Clear();foreach(var c in old)c.Dispose();phone=null;amount=null;ports=null;carrierButtons.Clear();
   if(key=="flexy")Flexy();else if(key=="settings")Settings();else if(key=="history")History();else if(key=="dashboard")Dashboard();else if(key=="clients")Clients();else if(key=="stock")Stock();else if(key=="sales")Sales();else Repairs();
  }
  void Flexy() {
   var layout=Table(2,1);CP(layout,62);CP(layout,38);RP(layout);page.Controls.Add(layout);
   var left=new CardPanel(p){Margin=new Padding(0,0,13,0),AutoScroll=true,AutoScrollMinSize=new Size(0,475)};var right=Table(1,2);CP(right,100);R(right,251);RP(right);
   Add(layout,left,0,0);Add(layout,right,1,0);
   var t=Table(1,9);CP(t,100);R(t,49);R(t,90);R(t,28);R(t,62);R(t,28);R(t,60);R(t,49);R(t,66);RP(t);left.Controls.Add(t);
   Add(t,L("↔  "+T("Flexy — Transfert de crédit","فليكسي — تحويل الرصيد","Flexy — Credit transfer"),18,true),0,0);
   var carriers=Table(3,1);CP(carriers,33.33f);CP(carriers,33.33f);CP(carriers,33.34f);RP(carriers);
   for(int i=0;i<Rules.Operators.Length;i++){string op=Rules.Operators[i];var b=B(op.ToUpperInvariant(),()=>{carrier=op;PaintCarriers();UpdateHint();SelectCarrierPort();},false,18);carrierButtons[op]=b;Add(carriers,b,i,0);}
   Add(t,carriers,0,1);PaintCarriers();
   carrierHint=L(T("Numéro du client","رقم الزبون","Customer number"),11,true,p.Muted);Add(t,carrierHint,0,2);
   phone=Input(phoneValue,28);phone.MaxLength=22;phone.TextChanged+=(s,e)=>{phoneValue=phone.Text;string guess=Rules.Guess(phone.Text);if(guess!=""){carrier=guess;PaintCarriers();SelectCarrierPort();}UpdateHint();};Add(t,phone,0,3);
   Add(t,L(T("Montant (DA)","المبلغ (دج)","Amount (DA)"),11,true,p.Muted),0,4);
   amount=Input(amountValue,27);amount.MaxLength=6;amount.TextChanged+=(s,e)=>amountValue=amount.Text;Add(t,amount,0,5);
   var quick=Table(5,1);for(int i=0;i<5;i++)CP(quick,20);RP(quick);int k=0;foreach(int n in new[]{50,100,200,300,500}){int v=n;Add(quick,B(v+" DA",()=>amount.Text=v.ToString()),k++,0);}Add(t,quick,0,6);
   send=B("➤  "+T("TRANSFERT","إرسال الرصيد","TRANSFER"),Transfer,true,23);Add(t,send,0,7);
   var note=L(T("Pilote : 1–500 DA / transfert. Vérifiez le numéro, le SIM et le montant. Ne répétez jamais si le réseau ne confirme pas.","تجربة ميدانية: 1–500 دج للعملية. تحقق من الرقم والشريحة والمبلغ. لا تكرر عملية غير مؤكدة.","Pilot: 1–500 DA per transfer. Check number, SIM and amount. Never retry an unconfirmed transfer."),10,false,p.Muted);note.Padding=new Padding(2,5,2,0);Add(t,note,0,8);
   var sim=new CardPanel(p){Margin=new Padding(0,0,0,10)};var sc=Table(1,5);CP(sc,100);R(sc,43);R(sc,41);R(sc,46);R(sc,43);RP(sc);sim.Controls.Add(sc);
   Add(sc,L("▣  SIM / COM",18,true,p.Accent),0,0);modemStatus=L("",11,true,p.Muted);Add(sc,modemStatus,0,1);
   ports=Combo(discovered.Select(x=>x.Port),portValue);ports.SelectedIndexChanged+=(s,e)=>{portValue=ports.SelectedItem==null?"":ports.SelectedItem.ToString();if(verified!=null&&verified.Port!=portValue)verified=null;UpdateModem();};Add(sc,ports,0,2);
   var controls=Table(2,1);CP(controls,50);CP(controls,50);RP(controls);scan=B("↻ "+T("Détecter","كشف المودم","Detect"),RefreshPorts);probe=B(T("Tester SIM","فحص الشريحة","Test SIM"),Probe);Add(controls,scan,0,0);Add(controls,probe,1,0);Add(sc,controls,0,3);
   var tools=Table(2,1);CP(tools,50);CP(tools,50);RP(tools);balance=B(T("Consulter solde","استعلام الرصيد","Check balance"),Balance);Add(tools,balance,0,0);Add(tools,B(T("Lire SMS","قراءة SMS","Read SMS"),ReadSms,false,10),1,0);Add(sc,tools,0,4);Add(right,sim,0,0);
   var ops=new CardPanel(p);var rt=Table(1,2);CP(rt,100);R(rt,45);RP(rt);ops.Controls.Add(rt);
   Add(rt,L("◷  "+T("Opérations récentes","آخر العمليات","Recent operations"),17,true),0,0);
   recent=Grid(new[]{T("Numéro","الرقم","Number"),"DA",T("État","الحالة","Status")});foreach(var a in D.Transfers.AsEnumerable().Reverse().Take(9))recent.Rows.Add(a.Phone,a.Amount,State(a.Status));Add(rt,recent,0,1);Add(right,ops,0,1);
   UpdateHint();UpdateModem();send.Enabled=!repo.HasPending;
  }
  void PaintCarriers(){foreach(var item in carrierButtons){bool on=item.Key==carrier;Color color=item.Key=="Mobilis"?Color.FromArgb(116,225,94):item.Key=="Djezzy"?Color.FromArgb(244,89,98):Color.FromArgb(255,79,98);item.Value.ForeColor=on?p.Accent:color;item.Value.BackColor=on?p.Line:p.Field;item.Value.FlatAppearance.BorderColor=on?p.Accent:p.Line;item.Value.FlatAppearance.BorderSize=on?2:1;}}
  void UpdateHint(){if(carrierHint==null||carrierHint.IsDisposed)return;carrierHint.Text=T("Numéro du client · réseau proposé : ","رقم الزبون · المتعامل المقترح: ","Customer number · suggested carrier: ")+carrier;}
  void UpdateModem(){if(modemStatus==null||modemStatus.IsDisposed)return;modemStatus.Text=verified!=null?(verified.Ready?"● "+verified.Operator+" · "+verified.Port+" · "+T("SIM vérifiée","شريحة مفحوصة","SIM checked")+(verified.Signal<0?"":" · "+verified.Signal+"/31"):"○ "+T("Vérifiez SIM / réseau","تحقق من الشريحة والشبكة","Check SIM / network")):"○ "+T("Aucun modem vérifié","لا مودم مفحوص بعد","No verified modem");modemStatus.ForeColor=verified!=null&&verified.Ready?p.Accent:p.Muted;}
  void SelectCarrierPort(){
   if(ports==null||ports.IsDisposed)return;
   var port=P(carrier).Port;
   if(!String.IsNullOrEmpty(port)&&ports.Items.Contains(port)&&port!=ChosenPort()){
    ports.SelectedItem=port;verified=null;UpdateModem();
   }
  }
  string ChosenPort(){return ports!=null&&!ports.IsDisposed&&ports.SelectedItem!=null?ports.SelectedItem.ToString():portValue;}
  Profile P(string op){var v=D.Profiles.FirstOrDefault(x=>x.Operator==op);if(v==null){v=new Profile{Operator=op,Port="",Template="",Balance=""};D.Profiles.Add(v);}return v;}
  void Busy(bool value){busy=value;nav.Enabled=!value;head.Enabled=!value;if(quickBar!=null)quickBar.Enabled=!value;page.Enabled=!value;UseWaitCursor=value;}
  void Work<TV>(Func<TV> job,Action<TV,Exception> done) {
   if(busy)return;Busy(true);ThreadPool.QueueUserWorkItem(_=>{TV data=default(TV);Exception error=null;try{data=job();}catch(Exception e){error=e;}
    if(!IsDisposed&&IsHandleCreated)try{BeginInvoke((MethodInvoker)(()=>{Busy(false);done(data,error);}));}catch(InvalidOperationException){}
   });
  }
  void RefreshPorts(){
   if(busy)return;Remember();
   Work(()=>Modem.Discover(),(result,error)=>{if(error!=null){Msg(error.Message);return;}discovered=result;verified=null;
    if(discovered.Count==0){portValue="";if(active=="flexy")ShowPage("flexy");Msg(T("Aucun port COM. Branchez le modem et installez le pilote officiel.","لا يوجد منفذ COM. صل المودم وثبّت تعريفه الرسمي.","No COM port. Connect the modem and install its official driver."));return;}
    if(!discovered.Any(x=>x.Port==portValue)){var firstKnown=discovered.FirstOrDefault(x=>!String.IsNullOrEmpty(x.Name));portValue=(firstKnown??discovered[0]).Port;}
    if(active=="flexy")ShowPage("flexy");
    // Automatically test only a single device identified by Windows as a modem.
    var known=discovered.Where(x=>!String.IsNullOrEmpty(x.Name)).Take(6).ToList();
    if(known.Count==1){portValue=known[0].Port;if(ports!=null&&ports.Items.Contains(portValue))ports.SelectedItem=portValue;Probe();}
    else if(known.Count>1){
     Work(()=>{var found=new List<PortInfo>();foreach(var k in known){try{var v=Modem.Inspect(k.Port,115200);v.Name=k.Name;found.Add(v);}catch{}}return found;},(checkedPorts,err)=>{
      if(err!=null)return;
      foreach(var found in checkedPorts.Where(x=>x.Ready)){
       var profile=P(found.Operator);if(String.IsNullOrEmpty(profile.Port))profile.Port=found.Port;
      }
      Safe(Save);
      var preferred=checkedPorts.FirstOrDefault(x=>x.Ready&&x.Operator==carrier&&P(carrier).Port==x.Port)??checkedPorts.FirstOrDefault(x=>x.Ready);
      if(preferred!=null){portValue=preferred.Port;if(ports!=null&&ports.Items.Contains(portValue))ports.SelectedItem=portValue;verified=preferred;UpdateModem();}
     });
    }
   });
  }
  void Probe(){
   string port=ChosenPort();if(!Rules.ValidPort(port)){Msg(T("Choisissez un port COM.","اختر منفذ COM.","Choose a COM port."));return;}int baud=P(carrier).Baud;verified=null;UpdateModem();
   Work(()=>Modem.Inspect(port,baud),(info,error)=>{if(error!=null){Msg(error.Message);return;}verified=info;UpdateModem();if(info.Ready){var profile=P(info.Operator);if(String.IsNullOrEmpty(profile.Port)){profile.Port=info.Port;Safe(Save);}}else Msg(T("Le modem ou le réseau n'a pas pu être confirmé.","تعذر التحقق من المودم أو الشبكة.","Modem or network could not be verified."));});
  }
  void ReadSms(){
   var pr=P(carrier);string port=ChosenPort(), op=carrier;
   if(!Rules.ValidPort(port)){Msg(T("Choisissez un port COM.","اختر منفذ COM.","Choose a COM port."));return;}
   if(!Ask(T("Lire les SMS non lus de cette SIM ? Ils peuvent passer en lus. Aucun effacement ni enregistrement.","قراءة الرسائل غير المقروءة لهذه الشريحة؟ قد تصبح مقروءة. لا حذف أو تخزين.","Read unread SMS on this SIM? They may be marked read. No deletion or storage.")))return;
   int baud=pr.Baud;Work(()=>Modem.ReadInbox(port,baud,op),(response,error)=>Msg(error==null?(String.IsNullOrWhiteSpace(response)?T("Aucune réponse SMS.","لا رد للرسائل.","No SMS response."):response):error.Message));
  }
  void Balance(){
   var pr=P(carrier);string port=ChosenPort();if(!Rules.ValidPort(port)||!Rules.ValidBalance(pr.Balance)){Msg(T("Configurez le code de consultation et le port dans Paramètres.","اضبط كود استعلام الرصيد والمنفذ في الإعدادات.","Set the balance query code and port in Settings."));return;}
   if(!Ask(T("Envoyer le code de consultation configuré pour ","إرسال كود استعلام الرصيد المضبوط للمتعامل ","Send configured balance query for ")+carrier+" / "+port+" ?"))return;
   string code=pr.Balance,op=carrier;int baud=pr.Baud;
   Work(()=>Modem.Send(port,baud,op,code,"",true),(response,error)=>Msg(error==null?(String.IsNullOrWhiteSpace(response)?T("Pas de réponse réseau.","لا رد من الشبكة.","No network response."):response):error.Message));
  }
  void Transfer(){
   Safe(()=>{
    if(!LicenseGate())return;
    if(repo.HasPending){Msg(T("Une opération non réglée bloque le prochain envoi. Consultez Historique.","توجد عملية غير مسوّاة. راجع السجل قبل إرسال جديد.","An unresolved operation blocks sending. Check History."));return;}
    string num=Rules.Normalize(phone.Text);int n;string port=ChosenPort();
    if(num==""||!Int32.TryParse(amount.Text,out n)||n<1||n>500){Msg(T("Numéro algérien valide et montant 1–500 DA requis.","أدخل رقمًا جزائريًا صحيحًا ومبلغًا بين 1 و500 دج.","Enter a valid Algerian number and 1–500 DA."));return;}
    string op=carrier;var pr=P(op);
    if(!Rules.ValidTemplate(pr.Template)||!Rules.ValidPort(port)||verified==null||!verified.Ready||verified.Port!=port||verified.Operator!=op){
     Msg(T("Configurez le vrai code USSD, puis vérifiez une SIM du réseau choisi.","اضبط كود USSD الحقيقي ثم افحص شريحة المتعامل المختار.","Configure the real USSD template, then verify a SIM for the chosen carrier."));return;}
    if(!String.IsNullOrEmpty(pr.Port)&&pr.Port!=port){Msg(T("Ce port n'est pas celui associé à cet opérateur.","المنفذ لا يطابق ملف المتعامل.","This port does not match the carrier profile."));return;}
    var duplicate=D.Transfers.Any(x=>x.Phone==num&&x.Amount==n&&x.Operator==op&&x.Status=="CONFIRMED"&&Fresh(x.Time));
    if(duplicate){Msg(T("Même numéro/montant confirmé récemment. Vérifiez avant de recommencer (2 min).","نفس الرقم والمبلغ مؤكّدان خلال دقيقتين. راجع قبل الإعادة.","Same number/amount confirmed recently. Review before retrying (2 min)."));return;}
    if(!Ask(T("ENVOI RÉEL, une seule fois. Vérifiez :","إرسال حقيقي مرة واحدة. تحقق من:","REAL TRANSFER, once only. Verify:")+"\n\n"+num+"\n"+op+" · "+port+"\n"+n+" DA\n\n"+T("Confirmer cette opération ?","هل تؤكد هذه العملية؟","Confirm this operation?")))return;
    string pin="";if(pr.Template.Contains("{pin}")){var fields=Prompt(T("PIN opérateur (non enregistré)","رمز PIN للمتعامل (لا يحفظ)","Operator PIN (not stored)"),new[]{ "PIN" },new[]{""},true);if(fields==null)return;pin=fields[0];}
    string code=Rules.Build(pr.Template,num,n,pin);
    var row=new Transfer{Id=Guid.NewGuid().ToString("N"),Time=DateTime.UtcNow.ToString("o"),Phone=num,Operator=op,Port=port,Amount=n,Status="PENDING",Note="Awaiting independent network confirmation"};
    D.Transfers.Add(row);
    try{Save();}catch{D.Transfers.Remove(row);throw;} // save before any serial command
    int baud=pr.Baud;
    Work(()=>Modem.Send(port,baud,op,code,pin,false),(response,error)=>{
     // Never persist the raw modem response or PIN. Never declare success on AT OK.
     row.Note=error==null?"Response received; verify independently":"Error or uncertain outcome; verify independently";Safe(Save);
     string details=error!=null?T("Réponse inconnue : ","نتيجة غير مؤكدة: ","Unknown outcome: ")+Rules.Redact(error.Message,pin,code):(String.IsNullOrWhiteSpace(response)?T("Pas de confirmation reçue.","لا تأكيد من الشبكة.","No confirmation received."):response);
     Msg(details+"\n\n"+T("Vérifiez la réception sur le téléphone et l'historique opérateur. Ne renvoyez pas ! Réglez l'opération dans Historique.","تحقق من الرصيد على الهاتف وسجل المتعامل. لا تعد الإرسال! سوّ العملية في السجل.","Verify receipt on the phone and operator history. Do not resend! Settle in History."));
     pin="";code="";ShowPage("history");
    });
   });
  }
  bool Fresh(string iso){DateTime t;return DateTime.TryParse(iso,null,DateTimeStyles.RoundtripKind,out t)&&DateTime.UtcNow-t.ToUniversalTime()<TimeSpan.FromMinutes(2);}
  string State(string s){return s=="CONFIRMED"?T("Confirmé","مؤكد","Confirmed"):s=="FAILED"?T("Non reçu","لم يصل","Not received"):T("À vérifier","قيد المراجعة","Review");}
  DataGridView Grid(string[] headers) {
   var g=new DataGridView{Dock=DockStyle.Fill,BackgroundColor=p.Field,BorderStyle=BorderStyle.None,ReadOnly=true,AllowUserToAddRows=false,AllowUserToDeleteRows=false,AllowUserToResizeRows=false,RowHeadersVisible=false,AutoSizeColumnsMode=DataGridViewAutoSizeColumnsMode.Fill,SelectionMode=DataGridViewSelectionMode.FullRowSelect,MultiSelect=false,EnableHeadersVisualStyles=false,CellBorderStyle=DataGridViewCellBorderStyle.SingleHorizontal,ColumnHeadersHeight=36,GridColor=p.Line,Font=new Font("Segoe UI",10)};
   g.DefaultCellStyle.BackColor=p.Field;g.DefaultCellStyle.ForeColor=p.Text;g.DefaultCellStyle.SelectionBackColor=p.Line;g.DefaultCellStyle.SelectionForeColor=p.Text;g.AlternatingRowsDefaultCellStyle.BackColor=p.Surface;g.ColumnHeadersDefaultCellStyle.BackColor=p.Side;g.ColumnHeadersDefaultCellStyle.ForeColor=p.Accent;g.RowTemplate.Height=34;
   for(int i=0;i<headers.Length;i++)g.Columns.Add("c"+i,headers[i]);return g;
  }
  TableLayoutPanel Screen(string title,string subtitle=""){
   var t=Table(1,4);CP(t,100);R(t,52);R(t,37);R(t,54);RP(t);page.Controls.Add(t);Add(t,L(title,24,true,p.Accent),0,0);Add(t,L(subtitle,11,false,p.Muted),0,1);return t;
  }
  FlowLayoutPanel Actions(TableLayoutPanel t){var f=new FlowLayoutPanel{Dock=DockStyle.Fill,WrapContents=false,AutoScroll=true,BackColor=p.Bg};Add(t,f,0,2);return f;}
  void ActionButton(FlowLayoutPanel f,string title,Action a,bool main=false){var b=B(title,()=>Safe(a),main);b.Width=Math.Max(145,title.Length*9+25);f.Controls.Add(b);}
  void History(){
   var t=Screen(T("Historique des transferts","سجل عمليات الشحن","Transfer history"),T("Seules les opérations confirmées après vérification indépendante sont comptabilisées.","لا تحسب عملية ناجحة إلا بعد التحقق المستقل.","Only independently verified transfers are counted as confirmed."));var acts=Actions(t);
   ledgerGrid=Grid(new[]{T("Date","التاريخ","Date"),T("Numéro","الرقم","Number"),T("Opérateur","المتعامل","Carrier"),"COM","DA",T("État","الحالة","State")});
   foreach(var v in D.Transfers.AsEnumerable().Reverse()){int idx=ledgerGrid.Rows.Add(v.Time,v.Phone,v.Operator,v.Port,v.Amount,State(v.Status));ledgerGrid.Rows[idx].Tag=v;}
   ActionButton(acts,T("Régler opération","تسوية العملية","Settle transfer"),Settle,true);
   ActionButton(acts,T("Rechercher","بحث","Search"),()=>{var result=Prompt(T("Filtrer l’historique","بحث في السجل","Filter history"),new[]{T("Numéro / opérateur","رقم / متعامل","Number / carrier")},new[]{""});if(result==null)return;string q=result[0].Trim();ledgerGrid.CurrentCell=null;foreach(DataGridViewRow item in ledgerGrid.Rows){var row=(Transfer)item.Tag;item.Visible=q==""||row.Phone.IndexOf(q,StringComparison.OrdinalIgnoreCase)>=0||row.Operator.IndexOf(q,StringComparison.OrdinalIgnoreCase)>=0;}});
   ActionButton(acts,T("Exporter CSV","تصدير CSV","Export CSV"),Export);
   ActionButton(acts,T("Retour Flexy","عودة إلى فليكسي","Back to Flexy"),()=>ShowPage("flexy"));Add(t,ledgerGrid,0,3);
  }
  void Settle(){
   if(ledgerGrid.CurrentRow==null)return;var row=ledgerGrid.CurrentRow.Tag as Transfer;if(row==null||row.Status!="PENDING")return;
   var choice=MessageBox.Show(this,T("Avez-vous vérifié auprès du client ET de l'opérateur ? Oui = reçu. Non = confirmé définitivement non reçu. Annuler = incertain (reste bloqué).","هل تحققت من الزبون والمتعامل؟ نعم = وصل. لا = ثبت نهائيًا أنه لم يصل. إلغاء = غير مؤكد ويبقى محجوزًا.","Did you verify with the customer AND operator? Yes = received. No = definitively not received. Cancel = uncertain (remains blocked).")+"\n"+row.Phone+" / "+row.Amount+" DA","ALOSTORA",MessageBoxButtons.YesNoCancel,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button3);
   if(choice==DialogResult.Cancel)return;
   string previous=row.Status, note=row.Note;row.Status=choice==DialogResult.Yes?"CONFIRMED":"FAILED";row.Note="Manually verified "+DateTime.UtcNow.ToString("o");try{Save();}catch{row.Status=previous;row.Note=note;throw;}ShowPage("history");
  }
  string Cell(string s){s=s??"";if(s.Length>0&&"=+-@".IndexOf(s[0])>=0)s="'"+s;return "\""+s.Replace("\"","\"\"")+"\"";}
  void Export(){using(var d=new SaveFileDialog{Filter="CSV|*.csv",FileName="Alostora-transfers.csv"}){if(d.ShowDialog()!=DialogResult.OK)return;var lines=new List<string>{"Id,Time,Phone,Operator,Port,Amount,Status"};foreach(var x in D.Transfers)lines.Add(String.Join(",",new[]{Cell(x.Id),Cell(x.Time),Cell(x.Phone),Cell(x.Operator),Cell(x.Port),x.Amount.ToString(),Cell(x.Status)}));File.WriteAllLines(d.FileName,lines,Encoding.UTF8);Msg(T("Export terminé","تم التصدير","Export completed"));}}
  void Dashboard(){
   var t=Screen(T("Tableau de bord","لوحة القيادة","Dashboard"),T("Données locales réelles — pas de chiffres fictifs.","بيانات محلية فعلية — دون أرقام وهمية.","Real local data — no fabricated figures."));var a=Actions(t);ActionButton(a,"Flexy",()=>ShowPage("flexy"),true);
   ActionButton(a,T("Sauvegarde","نسخ احتياطي","Backup"),Backup);
   var grid=Table(2,3);CP(grid,50);CP(grid,50);RP(grid,33.33f);RP(grid,33.33f);RP(grid,33.34f);Add(t,grid,0,3);
   Metric(grid,0,0,T("Transferts confirmés","عمليات مؤكدة","Confirmed transfers"),D.Transfers.Count(x=>x.Status=="CONFIRMED").ToString());
   Metric(grid,1,0,T("Crédit transféré","الرصيد المحول","Transferred credit"),D.Transfers.Where(x=>x.Status=="CONFIRMED").Sum(x=>(decimal)x.Amount).ToString("N0")+" DA");
   Metric(grid,0,1,T("À vérifier","عمليات غير مؤكدة","Pending review"),D.Transfers.Count(x=>x.Status=="PENDING").ToString());
   Metric(grid,1,1,T("Créances clients","ديون الزبائن","Customer debt"),D.Customers.Sum(x=>x.Debt).ToString("N0")+" DA");
   Metric(grid,0,2,T("Ventes enregistrées","مبيعات مسجلة","Recorded sales"),D.Sales.Sum(x=>x.Total).ToString("N0")+" DA");
   Metric(grid,1,2,T("Réparations ouvertes","صيانة قيد العمل","Open repairs"),D.Repairs.Count(x=>x.Status!="DONE").ToString());
  }
  void Metric(TableLayoutPanel t,int x,int y,string caption,string value){var c=new CardPanel(p){Margin=new Padding(6)};var tt=Table(1,2);CP(tt,100);R(tt,45);RP(tt);c.Controls.Add(tt);Add(tt,L(caption,13,true,p.Muted),0,0);Add(tt,L(value,30,true,p.Accent),0,1);Add(t,c,x,y);}
  string[] Prompt(string title,string[] labels,string[] values,bool secret=false){
   using(var dlg=new Form{Text=title,StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MinimizeBox=false,MaximizeBox=false,ShowInTaskbar=false,BackColor=p.Bg,ForeColor=p.Text,Font=Font,ClientSize=new Size(570,Math.Min(620,110+labels.Length*61))}){
    var table=Table(2,labels.Length+1);CP(table,38);CP(table,62);table.Padding=new Padding(14);dlg.Controls.Add(table);var inputs=new List<TextBox>();
    for(int i=0;i<labels.Length;i++){R(table,61);Add(table,L(labels[i],11,true),0,i);var input=Input(values[i],13);input.UseSystemPasswordChar=secret;inputs.Add(input);Add(table,input,1,i);}
    RP(table);var ok=B(T("Valider","تأكيد","Save"),()=>{dlg.DialogResult=DialogResult.OK;dlg.Close();},true);var cancel=B(T("Annuler","إلغاء","Cancel"),()=>{dlg.DialogResult=DialogResult.Cancel;dlg.Close();});Add(table,cancel,0,labels.Length);Add(table,ok,1,labels.Length);dlg.AcceptButton=ok;dlg.CancelButton=cancel;
    return dlg.ShowDialog(this)==DialogResult.OK?inputs.Select(i=>i.Text).ToArray():null;
   }
  }
  decimal Number(string s){decimal n;if(!Decimal.TryParse(s,NumberStyles.Number,CultureInfo.CurrentCulture,out n)&&!Decimal.TryParse(s,NumberStyles.Number,CultureInfo.InvariantCulture,out n))throw new ArgumentException(T("Montant invalide","مبلغ غير صحيح","Invalid amount"));if(n<0||n>1000000000m)throw new ArgumentException("Invalid amount");return n;}
  int Whole(string s){int n;if(!Int32.TryParse(s,out n)||n<0||n>1000000)throw new ArgumentException(T("Quantité invalide","كمية غير صحيحة","Invalid quantity"));return n;}
  void Clients(){
   var t=Screen(T("Clients","الزبائن","Customers"),T("Carnet clients et créances locales.","دفتر الزبائن والديون المحلية.","Local customer directory and debt."));var a=Actions(t);var g=Grid(new[]{T("Nom","الاسم","Name"),T("Téléphone","الهاتف","Phone"),T("Créance DA","الدين دج","Debt DA")});foreach(var x in D.Customers){int j=g.Rows.Add(x.Name,x.Phone,x.Debt);g.Rows[j].Tag=x;}
   ActionButton(a,T("Ajouter client","إضافة زبون","Add customer"),()=>{if(!LicenseGate())return;var f=Prompt(T("Nouveau client","زبون جديد","New customer"),new[]{T("Nom","الاسم","Name"),T("Téléphone","الهاتف","Phone")},new[]{"",""});if(f==null)return;string num=Rules.Normalize(f[1]);if(String.IsNullOrWhiteSpace(f[0])||num==""||D.Customers.Any(x=>x.Phone==num))throw new ArgumentException("Invalid / duplicate customer");var created=new Customer{Name=f[0].Trim(),Phone=num,Debt=0};D.Customers.Add(created);try{Save();}catch{D.Customers.Remove(created);throw;}ShowPage("clients");},true);
   ActionButton(a,T("Versement","تسديد دين","Payment"),()=>{if(g.CurrentRow==null)return;var c=(Customer)g.CurrentRow.Tag;var f=Prompt(T("Versement client","تسديد الزبون","Customer payment"),new[]{"DA"},new[]{"0"});if(f==null)return;decimal n=Number(f[0]);if(n<=0||n>c.Debt)throw new ArgumentException("Invalid payment");c.Debt-=n;var payment=new Payment{Time=DateTime.UtcNow.ToString("o"),Phone=c.Phone,Amount=n};D.Payments.Add(payment);try{Save();}catch{c.Debt+=n;D.Payments.Remove(payment);throw;}ShowPage("clients");});
   ActionButton(a,"Flexy",()=>{if(g.CurrentRow==null)return;phoneValue=((Customer)g.CurrentRow.Tag).Phone;carrier=Rules.Guess(phoneValue);ShowPage("flexy");});Add(t,g,0,3);
  }
  void Stock(){
   var t=Screen(T("Stock","المخزون","Stock"),T("Produits, codes-barres, quantité, coût et prix.","منتجات، باركود، كمية، تكلفة وسعر.","Products, barcode, quantity, cost and price."));var a=Actions(t);var g=Grid(new[]{T("Code","الرمز","Code"),T("Article","المنتج","Item"),T("Qté","الكمية","Qty"),T("Coût DA","التكلفة دج","Cost DA"),T("Prix DA","السعر دج","Price DA")});
   foreach(var x in D.Stock){int j=g.Rows.Add(x.Code,x.Name,x.Quantity,x.Cost,x.Price);g.Rows[j].Tag=x;}
   ActionButton(a,T("Ajouter article","إضافة سلعة","Add item"),()=>{if(!LicenseGate())return;var f=Prompt(T("Nouvel article","منتج جديد","New item"),new[]{T("Code / barcode","باركود","Code / barcode"),T("Nom","الاسم","Name"),T("Quantité","الكمية","Quantity"),T("Coût DA","التكلفة دج","Cost DA"),T("Prix DA","السعر دج","Price DA")},new[]{"","","0","0","0"});if(f==null)return;if(String.IsNullOrWhiteSpace(f[0])||String.IsNullOrWhiteSpace(f[1])||D.Stock.Any(x=>x.Code==f[0]))throw new ArgumentException("Invalid / duplicate item");var created=new Item{Code=f[0],Name=f[1],Quantity=Whole(f[2]),Cost=Number(f[3]),Price=Number(f[4])};D.Stock.Add(created);try{Save();}catch{D.Stock.Remove(created);throw;}ShowPage("stock");},true);
   ActionButton(a,T("Entrée stock","إدخال مخزون","Restock"),()=>{if(g.CurrentRow==null)return;var x=(Item)g.CurrentRow.Tag;var f=Prompt(T("Entrée stock","إدخال مخزون","Restock"),new[]{T("Quantité","الكمية","Quantity")},new[]{"1"});if(f==null)return;int old=x.Quantity;checked{x.Quantity+=Whole(f[0]);}try{Save();}catch{x.Quantity=old;throw;}ShowPage("stock");});Add(t,g,0,3);
  }
  void Sales(){
   var t=Screen(T("Caisse","نقطة البيع","Sales"),T("Vente d'articles par code. Le stock est décrémenté à l'enregistrement.","بيع السلع بالرمز؛ تخصم الكمية عند التسجيل.","Sell by product code; quantity decreases on saving."));var a=Actions(t);var g=Grid(new[]{T("Date","التاريخ","Date"),T("Article","السلعة","Item"),T("Qté","الكمية","Qty"),T("Total DA","المجموع دج","Total DA"),T("Client","الزبون","Customer")});
   foreach(var x in D.Sales.AsEnumerable().Reverse())g.Rows.Add(x.Date,x.Name,x.Quantity,x.Total,x.Customer);
   ActionButton(a,T("Nouvelle vente","بيع جديد","New sale"),()=>{if(!LicenseGate())return;var f=Prompt(T("Vente","بيع","Sale"),new[]{T("Code / barcode","باركود","Code / barcode"),T("Quantité","الكمية","Quantity"),T("Client téléphone (facultatif)","هاتف الزبون (اختياري)","Customer phone (optional)"),T("Paiement: cash / credit","الدفع: cash / credit","Payment: cash / credit")},new[]{"","1","","cash"});if(f==null)return;var x=D.Stock.FirstOrDefault(v=>v.Code==f[0]);int q=Whole(f[1]);if(x==null||q<1||q>x.Quantity)throw new ArgumentException("Invalid item / insufficient stock");bool credit=String.Equals(f[3],"credit",StringComparison.OrdinalIgnoreCase);if(!credit&&!String.Equals(f[3],"cash",StringComparison.OrdinalIgnoreCase))throw new ArgumentException("Use cash or credit");var client=D.Customers.FirstOrDefault(v=>v.Phone==Rules.Normalize(f[2]));if(credit&&client==null)throw new ArgumentException("Credit requires an existing customer");decimal total=x.Price*q;if(!Ask(x.Name+" × "+q+" = "+total+" DA"))return;var sale=new Sale{Date=DateTime.Now.ToString("s"),Code=x.Code,Name=x.Name,Quantity=q,Cost=q*x.Cost,Total=total,Customer=client==null?"":client.Phone};x.Quantity-=q;if(credit)client.Debt+=total;D.Sales.Add(sale);try{Save();}catch{D.Sales.Remove(sale);x.Quantity+=q;if(credit)client.Debt-=total;throw;}ShowPage("sales");},true);Add(t,g,0,3);
  }
  void Repairs(){
   var t=Screen(T("Réparation","الصيانة","Repairs"),T("Fiches d'appareils et suivi d'état.","بطاقات الأجهزة ومتابعة الحالة.","Device intake and status tracking."));var a=Actions(t);var g=Grid(new[]{T("Date","التاريخ","Date"),T("Client","الزبون","Customer"),T("Téléphone","الهاتف","Phone"),T("Appareil","الجهاز","Device"),T("Panne","العطب","Fault"),"DA",T("État","الحالة","Status")});
   foreach(var x in D.Repairs){int j=g.Rows.Add(x.Date,x.Name,x.Phone,x.Device,x.Fault,x.Price,x.Status=="DONE"?T("Terminé","منجز","Done"):T("En cours","قيد العمل","Open"));g.Rows[j].Tag=x;}
   ActionButton(a,T("Nouvelle fiche","بطاقة جديدة","New repair"),()=>{if(!LicenseGate())return;var f=Prompt(T("Fiche réparation","بطاقة صيانة","Repair intake"),new[]{T("Client","الزبون","Customer"),T("Téléphone","الهاتف","Phone"),T("Appareil","الجهاز","Device"),T("Panne","العطب","Fault"),"DA"},new[]{"","","","","0"});if(f==null)return;string n=Rules.Normalize(f[1]);if(n==""||String.IsNullOrWhiteSpace(f[0])||String.IsNullOrWhiteSpace(f[2]))throw new ArgumentException("Invalid repair");var created=new Repair{Date=DateTime.Now.ToString("s"),Name=f[0],Phone=n,Device=f[2],Fault=f[3],Price=Number(f[4]),Status="OPEN"};D.Repairs.Add(created);try{Save();}catch{D.Repairs.Remove(created);throw;}ShowPage("repairs");},true);
   ActionButton(a,T("Terminer","إنهاء الصيانة","Mark done"),()=>{if(g.CurrentRow==null)return;var repair=(Repair)g.CurrentRow.Tag;string old=repair.Status;repair.Status="DONE";try{Save();}catch{repair.Status=old;throw;}ShowPage("repairs");});Add(t,g,0,3);
  }
  void Settings(){
   var t=Screen(T("Paramètres modem","إعدادات المودم","Modem settings"),T("Codes réels fournis par votre distributeur; aucun code ou PIN inventé.","أكواد حقيقية من موزعك؛ لا أكواد وهمية ولا PIN محفوظ.","Use real codes supplied by your distributor; no invented codes or stored PIN."));var a=Actions(t);ActionButton(a,T("Sauvegarde","نسخ احتياطي","Backup"),Backup);
   ActionButton(a,T("Dossier données","مجلد البيانات","Data folder"),()=>Process.Start("explorer.exe",repo.Folder));
   ActionButton(a,T("Activation","تفعيل النسخة","Activation"),Activation,true);
   ActionButton(a,T("Tarif PRO","سعر PRO","PRO pricing"),()=>Msg(T("25 000 DA pour les 10 premiers clients payants, puis 30 000 DA. Conditions de licence confirmées à l’activation.","25,000 دج لأول 10 زبائن يدفعون، ثم 30,000 دج. شروط الترخيص تحدد عند التفعيل.","25,000 DA for the first 10 paying customers, then 30,000 DA. License terms confirmed at activation.")));
   var grid=Table(1,3);CP(grid,100);RP(grid,33.33f);RP(grid,33.33f);RP(grid,33.34f);Add(t,grid,0,3);
   for(int i=0;i<3;i++){string op=Rules.Operators[i];var pr=P(op);var c=new CardPanel(p){Margin=new Padding(0,3,0,4)};var ct=Table(2,2);CP(ct,75);CP(ct,25);R(ct,42);RP(ct);c.Controls.Add(ct);Add(ct,L(op,18,true,p.Accent),0,0);Add(ct,L((String.IsNullOrEmpty(pr.Port)?"COM —":pr.Port)+"  ·  "+pr.Baud,11,true),1,0);Add(ct,L(T("Code avec {num}, {amt}, {pin} facultatif · Solde séparé","القالب: {num}، {amt}، {pin} اختياري · كود الرصيد منفصل","Template: {num}, {amt}, optional {pin} · separate balance code"),11,false,p.Muted),0,1);Add(ct,B(T("Configurer","ضبط","Configure"),()=>Configure(op)),1,1);Add(grid,c,0,i);}
  }
  bool LicenseGate(){
   if(license.Allowed())return true;
   Msg(T("Essai terminé ou état de licence à vérifier. Activez PRO dans Paramètres. Les données restent accessibles.","انتهت التجربة أو يلزم فحص الترخيص. فعّل PRO في الإعدادات. تبقى بياناتك متاحة.","Trial ended or license needs review. Activate PRO in Settings. Your records remain accessible."));
   Activation();return false;
  }
  void Activation(){
   Safe(()=>{
    license.Allowed();
    using(var d=new Form{Text=T("Activation PRO","تفعيل PRO","PRO activation"),StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false,ClientSize=new Size(680,350),BackColor=p.Bg,Font=Font}){
     var table=Table(1,7);table.Padding=new Padding(14);R(table,42);R(table,40);R(table,45);R(table,35);R(table,63);R(table,52);RP(table);CP(table,100);d.Controls.Add(table);
     Add(table,L(T("Licence / essai 48h","الترخيص / تجربة 48 ساعة","License / 48h trial")+" · "+license.LastStatus,16,true,p.Accent),0,0);
     Add(table,L(T("Identifiant de l’appareil (à communiquer à ALOSTORA)","معرّف الجهاز لإرساله للمطور","Device ID (send to ALOSTORA)"),10),0,1);
     var device=Input(license.Device,10);device.ReadOnly=true;Add(table,device,0,2);
     Add(table,L(T("Clé d’activation reçue du propriétaire","رمز التفعيل من صاحب البرنامج","Activation key from the owner"),11),0,3);
     var token=Input("",12);token.Multiline=true;token.MaxLength=2048;Add(table,token,0,4);
     var actions=Table(3,1);CP(actions,33);CP(actions,34);CP(actions,33);RP(actions);
     Add(actions,B(T("Copier ID","نسخ المعرّف","Copy ID"),()=>Clipboard.SetText(license.Device)),0,0);
     Add(actions,B("WhatsApp",()=>Process.Start("https://wa.me/213655248301"),false,11),1,0);
     Add(actions,B(T("Activer","تفعيل","Activate"),()=>{if(license.Activate(token.Text)){RefreshLicenseStatus();Msg(T("Licence activée.","تم التفعيل.","License activated."));d.Close();}else Msg(T("Clé invalide, expirée ou pour un autre PC.","رمز غير صحيح أو منتهٍ أو لجهاز آخر.","Invalid, expired or wrong-device key."));},true,11),2,0);Add(table,actions,0,5);
     Add(table,L(T("Ne partagez jamais un PIN ou votre base de données.","لا تشارك PIN أو قاعدة البيانات.","Never share a PIN or your database."),10,false,p.Muted),0,6);d.ShowDialog(this);RefreshLicenseStatus();
    }
   });
  }
  void Configure(string op){Safe(()=>{var pr=P(op);var f=Prompt(op,new[]{"COM (ex. COM3)","Baud",T("Code USSD transfert","قالب USSD للتحويل","Transfer USSD template"),T("Code consultation solde","كود استعلام الرصيد","Balance query code")},new[]{pr.Port??"",pr.Baud.ToString(),pr.Template??"",pr.Balance??""});if(f==null)return;int speed;if((f[0]!=""&&!Rules.ValidPort(f[0]))||!Int32.TryParse(f[1],out speed)||!(new[]{9600,19200,38400,57600,115200}.Contains(speed))||(f[2]!=""&&!Rules.ValidTemplate(f[2]))||(f[3]!=""&&!Rules.ValidBalance(f[3])))throw new ArgumentException(T("Paramètres invalides. Les modèles nécessitent {num} et {amt}.","الإعدادات غير صحيحة؛ القالب يحتاج {num} و{amt}.","Invalid settings; template needs {num} and {amt}."));pr.Port=f[0].ToUpperInvariant();pr.Baud=speed;pr.Template=f[2];pr.Balance=f[3];verified=null;Save();ShowPage("settings");});}
  public static void QuickAccessSelfTest(){
   Action<bool,string> check=(v,m)=>{if(!v)throw new Exception(m);};
   var folder=Path.Combine(Path.GetTempPath(),"AlostoraQuickAccess-"+Guid.NewGuid().ToString("N"));
   try{
    Directory.CreateDirectory(folder);
    // Create legacy data with no LastDarkTheme member to test backwards compatibility.
    File.WriteAllText(Path.Combine(folder,"data.xml"),"<?xml version=\"1.0\"?><Data><Language>ar</Language><Theme>Obsidian</Theme></Data>");
    var repo=new Repository(folder);check(repo.Db.Theme=="Obsidian"&&repo.Db.LastDarkTheme=="Neon","legacy XML");
    repo.Db.Transfers.Add(new Transfer{Id="test",Status="PENDING",Amount=100});repo.Save();
    using(var f=new MainForm(repo)){
     check(f.quickBar.Controls.OfType<Button>().Count()==5,"toolbar count");
     foreach(string name in new[]{"activation","store","theme","mode","shortcuts"})check(f.quickBar.Controls.OfType<Button>().Any(b=>(string)b.Tag==name),"missing "+name);
     check(f.root.RowCount==4&&f.root.GetPositionFromControl(f.quickBar).Row==1,"main toolbar position");
     check(Shortcut(Keys.F8)=="activation"&&Shortcut(Keys.F10)=="store"&&Shortcut(Keys.F11)=="mode"&&Shortcut(Keys.Control|Keys.B)=="backup","shortcut mapping");
     check(Shortcut(Keys.Enter)==""&&Shortcut(Keys.Space)==""&&Shortcut(Keys.Control|Keys.Enter)=="","no send shortcut");
     f.SetTheme("Dark Sapphire");f.ToggleNight();check(repo.Db.Theme==Palette.Day&&new Repository(folder).Db.LastDarkTheme=="Dark Sapphire","day persistence");
     f.ToggleNight();check(repo.Db.Theme=="Dark Sapphire"&&new Repository(folder).Db.Theme=="Dark Sapphire","night restoration");
     check(f.repo.HasPending&&f.repo.Db.Transfers[0].Id=="test","pending data preserved");
     foreach(string lang in new[]{"ar","fr","en"}){repo.Db.Language=lang;f.BuildShell();check(f.quickBar.Controls.OfType<Button>().All(b=>!String.IsNullOrEmpty(b.Text)),"localized toolbar");}
     foreach(string key in new[]{"dashboard","clients","stock","sales","history","settings","flexy"})f.ShowPage(key);
    }
   }finally{if(Directory.Exists(folder))Directory.Delete(folder,true);}
  }
  void Backup(){using(var d=new SaveFileDialog{Filter="XML|*.xml",FileName="Alostora-backup-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".xml",OverwritePrompt=true}){if(d.ShowDialog()!=DialogResult.OK)return;repo.Backup(d.FileName);Msg(T("Sauvegarde créée. Gardez-la privée.","تم النسخ الاحتياطي؛ احتفظ بالملف بشكل خاص.","Backup created. Keep it private."));}}
 }
}
