using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Ports;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Xml.Serialization;
using System.Diagnostics;
using System.Management;

namespace Alostora {
 public class Transfer {
  public string Id, Time, Phone, Operator, Port, Status, Note;
  public int Amount;
 }
 public class Customer { public string Name, Phone; public decimal Debt; }
 public class Item { public string Name, Code; public int Quantity; public decimal Cost, Price; }
 public class Repair { public string Date, Name, Phone, Device, Fault, Status; public decimal Price; }
 public class Sale { public string Date, Code, Name, Customer; public int Quantity; public decimal Cost, Total; }
 public class Payment { public string Time, Phone; public decimal Amount; }
 public class Profile { public string Operator, Port, Template, Balance; public int Baud=115200; }
 public class Data {
  public string Language="fr", Theme="Neon", LastDarkTheme="Neon";
  public List<Transfer> Transfers=new List<Transfer>();
  public List<Profile> Profiles=new List<Profile>();
  public List<Customer> Customers=new List<Customer>();
  public List<Item> Stock=new List<Item>();
  public List<Sale> Sales=new List<Sale>();
  public List<Repair> Repairs=new List<Repair>();
  public List<Payment> Payments=new List<Payment>();
 }
 public sealed class Repository {
  public readonly string Folder;
  readonly string file; readonly XmlSerializer serializer=new XmlSerializer(typeof(Data));
  public Data Db {get; private set;}
  public Repository(string folder) {
   Folder=folder; Directory.CreateDirectory(folder); file=Path.Combine(folder,"data.xml");
   if(File.Exists(file)) using(var fs=File.OpenRead(file)) Db=(Data)serializer.Deserialize(fs);
   else {Db=new Data();string lang=System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName;Db.Language=lang=="ar"?"ar":lang=="en"?"en":"fr";}
   if(Db==null || Db.Transfers==null || Db.Profiles==null || Db.Customers==null || Db.Stock==null || Db.Sales==null || Db.Repairs==null || Db.Payments==null) throw new IOException("Invalid database. Restore a verified backup.");
  }
  public void Save() {
   string temp=Path.Combine(Folder,"data."+Guid.NewGuid().ToString("N")+".tmp");
   try {
    using(var fs=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){serializer.Serialize(fs,Db);fs.Flush(true);}
    if(File.Exists(file)) File.Replace(temp,file,Path.Combine(Folder,"data.previous.xml"),true); else File.Move(temp,file);
   } finally {if(File.Exists(temp)) File.Delete(temp);}
  }
  public void Backup(string target) {Save();File.Copy(file,target,false);}
  public bool HasPending {get {return Db.Transfers.Any(t=>t.Status=="PENDING");}}
 }
 public static class Rules {
  public static readonly string[] Operators={"Mobilis","Djezzy","Ooredoo"};
  public static string Normalize(string s) {
   s=(s??"").Trim(); var b=new StringBuilder();
   foreach(char c in s) { if(c>='0'&&c<='9')b.Append(c); else if(c>='٠'&&c<='٩')b.Append((char)('0'+c-'٠'));else if(c>='۰'&&c<='۹')b.Append((char)('0'+c-'۰'));else if(c=='+'||c==' '||c=='-'||c=='('||c==')'){if(c=='+')b.Append(c);}else return ""; }
   s=b.ToString();if(s.StartsWith("+213"))s="0"+s.Substring(4);else if(s.StartsWith("00213"))s="0"+s.Substring(5);
   return Regex.IsMatch(s,@"^0[567][0-9]{8}$")?s:"";
  }
  public static string Guess(string phone) {phone=Normalize(phone);if(phone=="")return "";return phone[1]=='5'?"Ooredoo":(phone[1]=='6'?"Mobilis":"Djezzy");}
  public static bool ValidPort(string s) {return Regex.IsMatch(s??"",@"^COM[1-9][0-9]{0,3}$",RegexOptions.IgnoreCase);}
  public static bool ValidTemplate(string s) {
   if(String.IsNullOrEmpty(s)||s.Length>110||!s.Contains("{num}")||!s.Contains("{amt}"))return false;
   var raw=s.Replace("{num}","1").Replace("{amt}","1").Replace("{pin}","1");
   return Regex.IsMatch(raw,@"^[*#][0-9*#]{1,108}#$");
  }
  public static bool ValidBalance(string s){return !String.IsNullOrEmpty(s)&&s.Length<60&&Regex.IsMatch(s,@"^[*#][0-9*#]+#$");}
  public static string Build(string template,string number,int amount,string pin) {
   if(!ValidTemplate(template)||Normalize(number)!=number||amount<1||amount>500)throw new ArgumentException("Invalid field-pilot transfer");
   if(template.Contains("{pin}")&&!Regex.IsMatch(pin??"",@"^[0-9]{1,12}$"))throw new ArgumentException("Invalid PIN");
   return template.Replace("{num}",number).Replace("{amt}",amount.ToString(System.Globalization.CultureInfo.InvariantCulture)).Replace("{pin}",pin??"");
  }
  public static string Network(string response) {
   response=(response??"").ToLowerInvariant();
   if(response.Contains("mobilis")||Regex.IsMatch(response,@"(?<![0-9])60301(?![0-9])"))return "Mobilis";
   if(response.Contains("djezzy")||Regex.IsMatch(response,@"(?<![0-9])60302(?![0-9])"))return "Djezzy";
   if(response.Contains("ooredoo")||response.Contains("nedjma")||Regex.IsMatch(response,@"(?<![0-9])60303(?![0-9])"))return "Ooredoo";
   return "";
  }
  public static int Signal(string text) {
   var m=Regex.Match(text??"",@"\+CSQ:\s*(\d{1,2})\s*,"); int value;
   return m.Success && Int32.TryParse(m.Groups[1].Value,out value)&&value>=0&&value<=31?value:-1;
  }
  public static string DecodeUssd(string raw) {
   if(String.IsNullOrWhiteSpace(raw))return "";
   var m=Regex.Match(raw,@"\+CUSD:\s*(\d+)\s*,\s*""([^""\r\n]*)""(?:\s*,\s*(\d+))?");
   if(!m.Success)return raw;
   string message=m.Groups[2].Value;int dcs;
   if(Int32.TryParse(m.Groups[3].Value,out dcs)&&(dcs==72||dcs==8)&&message.Length%4==0&&Regex.IsMatch(message,@"^[0-9a-fA-F]+$")){
    try{byte[] bytes=new byte[message.Length/2];for(int i=0;i<bytes.Length;i++)bytes[i]=Convert.ToByte(message.Substring(i*2,2),16);message=Encoding.BigEndianUnicode.GetString(bytes);}catch{}
   }
   return "USSD status: "+m.Groups[1].Value+"\r\n"+message;
  }
  public static string Redact(string text,string pin,string code) {
   text=text??"";
   if(!String.IsNullOrEmpty(code))text=text.Replace(code,"[USSD]");
   if(!String.IsNullOrEmpty(pin))text=text.Replace(pin,"[PIN]");
   return text.Length>1500?text.Substring(0,1500):text;
  }
  public static void SelfTest() {
   Action<bool,string> check=(x,s)=>{if(!x)throw new Exception(s);};
   check(Normalize("0550 12 34 56")=="0550123456","normalization");
   check(Normalize("+213 550 12 34 56")=="0550123456","country code");
   check(Normalize("٠٦٦١١٢٣٤٥٦")=="0661123456","Arabic digits");
   check(Normalize("0550123456a")=="","invalid number");
   check(Guess("0550123456")=="Ooredoo"&&Guess("0661123456")=="Mobilis"&&Guess("0771123456")=="Djezzy","prefix");
   check(ValidTemplate("*123*{num}*{amt}*{pin}#"),"template");
   check(!ValidTemplate("*123*{num}*{amt}#\rAT"),"injection");
   check(!ValidTemplate("*123*{num}#"),"missing amount");
   check(Build("*123*{num}*{amt}*{pin}#","0550123456",100,"3456")=="*123*0550123456*100*3456#","build command");
   bool blocked=false;try{Build("*123*{num}*{amt}#","0550123456",501,"");}catch(ArgumentException){blocked=true;}check(blocked,"pilot limit");
   check(Network("+COPS: 0,0,\"Mobilis\"")=="Mobilis","network");
   check(Network("+COPS: 0,2,\"60302\"")=="Djezzy"&&Network("+COPS: 0,2,\"60303\"")=="Ooredoo","numeric network");
   check(Signal("+CSQ: 21,99")==21&&Signal("+CSQ: 99,99")==-1,"signal");
   check(DecodeUssd("+CUSD: 0,\"06310635064A062F\",72").Contains("رصيد"),"Arabic response");
   check(Redact("echo 1234","1234","")=="echo [PIN]","redact");
   var dir=Path.Combine(Path.GetTempPath(),"AlostoraSelfTest-"+Guid.NewGuid().ToString("N"));
   try{var repo=new Repository(dir);repo.Db.Transfers.Add(new Transfer{Id="test",Status="PENDING",Amount=100});repo.Save();check(new Repository(dir).HasPending,"durable pending");repo.Db.Transfers[0].Status="CONFIRMED";repo.Save();check(!new Repository(dir).HasPending,"settlement");}
   finally{if(Directory.Exists(dir))Directory.Delete(dir,true);}
  }
 }
 public class PortInfo {
  public string Port, Name, Operator, Status; public bool Ready; public int Signal=-1;
  public override string ToString(){return Port+(String.IsNullOrEmpty(Operator)?"":" · "+Operator)+(String.IsNullOrEmpty(Name)?"":" · "+Name);}
 }
 public static class Modem {
  static SerialPort Open(string port,int baud) {
   if(!Rules.ValidPort(port))throw new ArgumentException("Invalid COM port");
   var s=new SerialPort(port.ToUpperInvariant(),baud,Parity.None,8,StopBits.One);
   s.ReadTimeout=1500;s.WriteTimeout=2000;s.Handshake=Handshake.None;s.DtrEnable=true;s.RtsEnable=true;s.Encoding=Encoding.ASCII;
   try{s.Open();return s;}catch{s.Dispose();throw;}
  }
  static string Read(SerialPort s,string command,int ms,bool ussd) {
   s.DiscardInBuffer();s.Write(command+"\r");var result=new StringBuilder();var w=Stopwatch.StartNew();
   while(w.ElapsedMilliseconds<ms) {
    Thread.Sleep(60);var part=s.ReadExisting();if(part.Length>0) result.Append(part);
    string text=result.ToString();
    if(text.Length>16384)break;
    if(text.Contains("\r\nERROR\r\n")||text.Contains("+CME ERROR:")||text.Contains("+CMS ERROR:"))break;
    if(ussd){if(text.Contains("+CUSD:")&&text.EndsWith("\n"))break;}
    else if(text.Contains("\r\nOK\r\n")||text.EndsWith("\nOK\r\n"))break;
   }
   return result.ToString();
  }
  public static List<PortInfo> Discover() {
   var ports=SerialPort.GetPortNames().Where(Rules.ValidPort).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x=>x).Select(x=>new PortInfo{Port=x,Name="",Operator="",Status="FOUND"}).ToList();
   // WMI identifies modem devices without sending commands to unrelated serial hardware.
   try{using(var q=new ManagementObjectSearcher("SELECT Name,AttachedTo FROM Win32_POTSModem"))using(var results=q.Get()){
    foreach(ManagementObject row in results){string port=Convert.ToString(row["AttachedTo"]);var p=ports.FirstOrDefault(x=>String.Equals(x.Port,port,StringComparison.OrdinalIgnoreCase));if(p!=null)p.Name=Convert.ToString(row["Name"]);}
   }}catch(ManagementException){}catch(UnauthorizedAccessException){}
   try{using(var q=new ManagementObjectSearcher("SELECT Name FROM Win32_PnPEntity WHERE Name LIKE '%(COM%'"))using(var results=q.Get()){
    foreach(ManagementObject row in results){string name=Convert.ToString(row["Name"]);if(!Regex.IsMatch(name,@"modem|AT port|PC UI interface",RegexOptions.IgnoreCase))continue;var match=Regex.Match(name,@"\((COM[0-9]+)\)",RegexOptions.IgnoreCase);if(!match.Success)continue;var p=ports.FirstOrDefault(x=>String.Equals(x.Port,match.Groups[1].Value,StringComparison.OrdinalIgnoreCase));if(p!=null&&String.IsNullOrEmpty(p.Name))p.Name=name;}
   }}catch(ManagementException){}catch(UnauthorizedAccessException){}
   return ports;
  }
  public static PortInfo Inspect(string port,int baud) {
   var p=new PortInfo{Port=port,Status="UNRESPONSIVE",Name=""};
   using(var s=Open(port,baud)){
    string at=Read(s,"AT",2500,false);if(!at.Contains("OK"))return p;
    string pin=Read(s,"AT+CPIN?",2800,false);
    string net=Read(s,"AT+COPS?",3500,false);
    p.Signal=Rules.Signal(Read(s,"AT+CSQ",2000,false));
    p.Operator=Rules.Network(net);p.Ready=pin.IndexOf("+CPIN: READY",StringComparison.OrdinalIgnoreCase)>=0&&!String.IsNullOrEmpty(p.Operator);
    p.Status=p.Ready?"READY":"CHECK SIM/NETWORK";
   }
   return p;
  }
  public static string ReadInbox(string port,int baud,string carrier) {
   using(var s=Open(port,baud)){
    if(!Read(s,"AT",2500,false).Contains("OK"))throw new IOException("Modem not responding");
    if(!Read(s,"AT+CPIN?",3500,false).Contains("+CPIN: READY"))throw new IOException("SIM not ready");
    if(Rules.Network(Read(s,"AT+COPS?",3500,false))!=carrier)throw new IOException("Network not verified");
    if(!Read(s,"AT+CMGF=1",3500,false).Contains("OK"))throw new IOException("SMS text mode unsupported");
    return Read(s,"AT+CMGL=\"REC UNREAD\"",10000,false);
   }
  }
  public static string Send(string port,int baud,string carrier,string code,string pin,bool query) {
   if(String.IsNullOrEmpty(code)||code.Length>150||!Regex.IsMatch(code,@"^[*#][0-9*#]+#$"))throw new ArgumentException("Invalid USSD command");
   using(var s=Open(port,baud)){
    if(!Read(s,"AT",2500,false).Contains("OK"))throw new IOException("Modem not responding");
    string ready=Read(s,"AT+CPIN?",3500,false);
    if(!ready.Contains("+CPIN: READY"))throw new IOException("SIM is not ready");
    string net=Rules.Network(Read(s,"AT+COPS?",3500,false));
    if(net!=carrier)throw new IOException("Network not verified: "+(net==""?"unknown":net));
    // No automatic retry, second command, SMS, or success inferred from OK.
    string raw=Read(s,"AT+CUSD=1,\""+code+"\",15",45000,true);
    return Rules.Redact(Rules.DecodeUssd(Rules.Redact(raw,pin,code)),pin,code);
   }
  }
 }
}
