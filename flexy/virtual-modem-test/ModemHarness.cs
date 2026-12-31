// Test-only port shim. Compiled with unchanged Core.cs, NEVER with the customer executable.
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Ports;
using System.Linq;

namespace Alostora {
 public sealed class SerialPort : IDisposable {
  public static string NetworkReply, SimReply, UssdReply;
  public static bool DropOnUssd, NoAt;
  public static List<string> Commands = new List<string>();
  readonly Queue<string> chunks = new Queue<string>();
  public int ReadTimeout, WriteTimeout;
  public Handshake Handshake;
  public bool DtrEnable, RtsEnable;
  public System.Text.Encoding Encoding;
  public SerialPort(string port,int baud,Parity parity,int bits,StopBits stop) {
   if(port!="COM77" || baud!=115200 || parity!=Parity.None || bits!=8 || stop!=StopBits.One)throw new IOException("Unexpected simulated port configuration");
  }
  public static string[] GetPortNames(){return new[]{"COM77"};}
  public void Open(){}
  public void Dispose(){}
  public void DiscardInBuffer(){chunks.Clear();}
  public static void Reset(string network,string sim,string reply){NetworkReply=network;SimReply=sim;UssdReply=reply;DropOnUssd=false;NoAt=false;Commands.Clear();}
  public void Write(string command){
   Commands.Add(command);
   string response;
   if(command=="AT\r")response=NoAt?"":"\r\nOK\r\n";
   else if(command=="AT+CPIN?\r")response=SimReply;
   else if(command=="AT+COPS?\r")response=NetworkReply;
   else if(command=="AT+CSQ\r")response="\r\n+CSQ: 22,99\r\nOK\r\n";
   else if(command=="AT+CMGF=1\r")response="\r\nOK\r\n";
   else if(command=="AT+CMGL=\"REC UNREAD\"\r")response="\r\n+CMGL: 1,\"REC UNREAD\",\"TEST\"\r\nSIMULATED SMS\r\nOK\r\n";
   else if(command.StartsWith("AT+CUSD=1,\"")){
    if(DropOnUssd)throw new IOException("Simulated modem disconnected during write");
    response=UssdReply;
   }else throw new IOException("Unexpected command in simulator");
   if(String.IsNullOrEmpty(response))return;
   // Emulate fragmented serial delivery, including OK preceding a later USSD result.
   if(command.StartsWith("AT+CUSD") && response.StartsWith("\r\nOK\r\n") && response.Length>6){chunks.Enqueue("\r\nOK\r\n");response=response.Substring(6);}
   int n=Math.Min(7,response.Length);
   chunks.Enqueue(response.Substring(0,n));if(response.Length>n)chunks.Enqueue(response.Substring(n));
  }
  public string ReadExisting(){return chunks.Count==0?"":chunks.Dequeue();}
 }
 public static class ModemHarness {
  const string ready="\r\n+CPIN: READY\r\nOK\r\n", locked="\r\n+CPIN: SIM PIN\r\nOK\r\n";
  const string fakeCode="*999*0550123456*100*1234#"; // never sent outside the in-memory shim
  static int pass,fail;
  static string Net(string code){return "\r\n+COPS: 0,2,\""+code+"\"\r\nOK\r\n";}
  static void Check(bool ok,string why){if(!ok)throw new Exception(why);}
  static int CountUssd(){return SerialPort.Commands.Count(c=>c.StartsWith("AT+CUSD="));}
  static void Case(string label,Action run){try{run();pass++;Console.WriteLine("PASS "+label);}catch(Exception ex){fail++;Console.WriteLine("FAIL "+label+": "+ex.Message);}}
  static void Block(Action work){bool blocked=false;try{work();}catch(IOException){blocked=true;}Check(blocked,"Expected IOException");}
  public static int Main(){
   Console.WriteLine("Virtual modem: in-memory AT/USSD responses; unchanged production Core.cs. No physical modem, SIM or live recharge.");
   foreach(var pair in new[]{new[]{"60301","Mobilis"},new[]{"60302","Djezzy"},new[]{"60303","Ooredoo"}}){
    var local=pair;
    Case("detect "+local[1],()=>{SerialPort.Reset(Net(local[0]),ready,"");var p=Modem.Inspect("COM77",115200);Check(p.Ready&&p.Operator==local[1]&&p.Signal==22,"Unexpected detection");});
    Case("USSD simulated "+local[1],()=>{SerialPort.Reset(Net(local[0]),ready,"\r\nOK\r\n\r\n+CUSD: 0,\"SIMULATED RESULT\",15\r\n");string result=Modem.Send("COM77",115200,local[1],fakeCode,"1234",false);Check(result.Contains("SIMULATED RESULT")&&CountUssd()==1,"Expected delayed result and one request");});
   }
   Case("SIM locked blocks send",()=>{SerialPort.Reset(Net("60303"),locked,"");Block(()=>Modem.Send("COM77",115200,"Ooredoo",fakeCode,"1234",false));Check(CountUssd()==0,"USSD attempted on locked SIM");});
   Case("wrong carrier blocks send",()=>{SerialPort.Reset(Net("60301"),ready,"");Block(()=>Modem.Send("COM77",115200,"Ooredoo",fakeCode,"1234",false));Check(CountUssd()==0,"USSD attempted on wrong carrier");});
   Case("unknown carrier blocks send",()=>{SerialPort.Reset(Net("99999"),ready,"");Block(()=>Modem.Send("COM77",115200,"Ooredoo",fakeCode,"1234",false));Check(CountUssd()==0,"USSD attempted on unknown carrier");});
   Case("unresponsive modem blocks send",()=>{SerialPort.Reset(Net("60303"),ready,"");SerialPort.NoAt=true;Block(()=>Modem.Send("COM77",115200,"Ooredoo",fakeCode,"1234",false));Check(CountUssd()==0,"USSD attempted on unresponsive modem");});
   Case("balance UCS2 decode",()=>{SerialPort.Reset(Net("60303"),ready,"\r\nOK\r\n\r\n+CUSD: 0,\"06310635064A062F\",72\r\n");var s=Modem.Send("COM77",115200,"Ooredoo","*999#","",true);Check(s.Contains("رصيد")&&CountUssd()==1,"Missing decoded response");});
   Case("operator ERROR no automatic retry",()=>{SerialPort.Reset(Net("60303"),ready,"\r\n+CME ERROR: 30\r\n");var s=Modem.Send("COM77",115200,"Ooredoo",fakeCode,"1234",false);Check(s.Contains("ERROR")&&CountUssd()==1,"Error lost or retried");});
   Case("disconnect no automatic retry",()=>{SerialPort.Reset(Net("60303"),ready,"");SerialPort.DropOnUssd=true;Block(()=>Modem.Send("COM77",115200,"Ooredoo",fakeCode,"1234",false));Check(CountUssd()==1,"Unexpected retry");});
   Case("generic OK not proof; no retry",()=>{SerialPort.Reset(Net("60303"),ready,"\r\nOK\r\n");var s=Modem.Send("COM77",115200,"Ooredoo",fakeCode,"1234",false);Check(s.Trim()=="OK"&&CountUssd()==1,"Expected only ambiguous OK after timeout");});
   Case("redact simulated PIN and USSD echo",()=>{SerialPort.Reset(Net("60303"),ready,"\r\n"+fakeCode+"\r\n+CUSD: 0,\"PIN 1234\",15\r\n");var s=Modem.Send("COM77",115200,"Ooredoo",fakeCode,"1234",false);Check(!s.Contains(fakeCode)&&!s.Contains("1234"),"Sensitive input not masked");});
   Case("SMS read only; no delete",()=>{SerialPort.Reset(Net("60303"),ready,"");var s=Modem.ReadInbox("COM77",115200,"Ooredoo");Check(s.Contains("SIMULATED SMS")&&!SerialPort.Commands.Any(x=>x.Contains("CMGD")),"SMS missing or deletion command");});
   Case("existing production Rules and Repository self-tests",()=>Rules.SelfTest());
   Case("persist PENDING through disconnection and program restart",()=>{
    string dir=Path.Combine(Path.GetTempPath(),"AlostoraVirtual-"+Guid.NewGuid().ToString("N"));try{
     var repo=new Repository(dir);repo.Db.Transfers.Add(new Transfer{Id="sim",Status="PENDING",Amount=100});repo.Save();
     SerialPort.Reset(Net("60303"),ready,"");SerialPort.DropOnUssd=true;Block(()=>Modem.Send("COM77",115200,"Ooredoo",fakeCode,"1234",false));
     var reopened=new Repository(dir);Check(reopened.HasPending&&reopened.Db.Transfers.Count==1&&CountUssd()==1,"Pending lost or duplicate send");
     reopened.Db.Transfers[0].Status="CONFIRMED";reopened.Save();Check(!new Repository(dir).HasPending,"Manual settlement failed");
    }finally{if(Directory.Exists(dir))Directory.Delete(dir,true);}
   });
   Case("production RSA fixture accepted; modified/wrong/expired rejected",()=>LicenseState.SelfTest());
   Console.WriteLine("RESULT "+pass+" PASS, "+fail+" FAIL. Simulation does not validate physical USB/COM drivers or network recharge.");
   return fail==0?0:1;
  }
 }
}
