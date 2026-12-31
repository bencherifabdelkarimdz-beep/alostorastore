using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Xml.Serialization;

namespace AlostoraPos {
 public class Product {
  public string Code, Name;
  public int Stock, WarrantyDays;
  public decimal Cost, Price;
 }
 public class SaleLine {
  public string Code, Name;
  public int Qty, WarrantyDays;
  public decimal UnitCost, UnitPrice;
  [XmlIgnore] public decimal Total {get{return Qty*UnitPrice;}}
 }
 public class Invoice {
  public string Id, Time, Shop;
  public decimal Paid;
  public List<SaleLine> Lines=new List<SaleLine>();
  [XmlIgnore] public decimal Total {get{return Lines.Sum(x=>x.Total);}}
  [XmlIgnore] public decimal Margin {get{return Lines.Sum(x=>x.Qty*(x.UnitPrice-x.UnitCost));}}
  [XmlIgnore] public decimal Change {get{return Paid-Total;}}
 }
 public class Expense {public string Time, Label;public decimal Amount;}
 public class Repair {public string Id, Time, Customer, Phone, Device, Fault, Status;public decimal Estimated;}
 public class PosData {
  public string Shop="ALOSTORA POS";
  public List<Product> Products=new List<Product>();
  public List<Invoice> Invoices=new List<Invoice>();
  public List<Expense> Expenses=new List<Expense>();
  public List<Repair> Repairs=new List<Repair>();
 }
 public static class Rules {
  public static string Code(string raw){
   string value=(raw??"").Trim(' ','\t','\r','\n');
   if(value.Length<1||value.Length>128||value.Any(c=>Char.IsControl(c)||Char.IsSurrogate(c)))throw new ArgumentException("رمز باركود غير صالح.");
   return value;
  }
  public static string Name(string text,int max=160){
   string v=(text??"").Trim();if(v.Length<1||v.Length>max||v.Any(Char.IsControl))throw new ArgumentException("الاسم أو الوصف غير صالح.");return v;
  }
  public static decimal Money(string s){decimal v;if(!Decimal.TryParse(s,NumberStyles.Number,CultureInfo.CurrentCulture,out v)&&!Decimal.TryParse(s,NumberStyles.Number,CultureInfo.InvariantCulture,out v))throw new ArgumentException("مبلغ غير صالح.");return Money(v);}
  public static decimal Money(decimal v){if(v<0||v>1000000000m||Decimal.Round(v,2)!=v)throw new ArgumentException("المبلغ خارج الحدود أو به أكثر من منزلتين عشريتين.");return v;}
  public static int Whole(string s,int min=0,int max=1000000){int v;if(!Int32.TryParse(s,out v)||v<min||v>max)throw new ArgumentException("الكمية أو العدد غير صالح.");return v;}
  public static Product Find(PosData data,string input){var code=Code(input);return data.Products.SingleOrDefault(x=>String.Equals(x.Code,code,StringComparison.Ordinal));}
  public static Product Need(PosData data,string code){var p=Find(data,code);if(p==null)throw new ArgumentException("المنتج غير مسجل: "+Code(code));return p;}
  public static void AddProduct(PosData d,string code,string name,int stock,decimal cost,decimal price,int warranty){
   code=Code(code);name=Name(name);if(Find(d,code)!=null)throw new ArgumentException("الباركود موجود مسبقا.");
   if(stock<0||stock>1000000||warranty<0||warranty>3650)throw new ArgumentException("كمية أو ضمان غير صالح.");
   d.Products.Add(new Product{Code=code,Name=name,Stock=stock,Cost=Money(cost),Price=Money(price),WarrantyDays=warranty});
  }
  public static void Restock(PosData d,string code,int qty){var p=Need(d,code);if(qty<1||p.Stock>1000000-qty)throw new ArgumentException("كمية غير صالحة.");p.Stock+=qty;}
  public static void AddToCart(PosData d,Dictionary<string,int> cart,string code){
   var p=Need(d,code);int q;cart.TryGetValue(p.Code,out q);if(q>=p.Stock)throw new ArgumentException("الكمية المتاحة غير كافية.");cart[p.Code]=q+1;
  }
  public static void SetQty(PosData d,Dictionary<string,int> cart,string code,int qty){
   var p=Need(d,code);if(qty<0||qty>p.Stock)throw new ArgumentException("الكمية المتاحة غير كافية.");if(qty==0)cart.Remove(p.Code);else cart[p.Code]=qty;
  }
  public static decimal CartTotal(PosData d,Dictionary<string,int> cart){return cart.Sum(x=>Need(d,x.Key).Price*x.Value);}
  public static Invoice Checkout(PosData d,Dictionary<string,int> cart,decimal paid,DateTime now){
   if(cart.Count==0)throw new ArgumentException("السلة فارغة.");
   var invoice=new Invoice{Id=now.ToString("yyyyMMdd-HHmmss",CultureInfo.InvariantCulture)+"-"+Guid.NewGuid().ToString("N").Substring(0,8),Time=now.ToString("o"),Shop=d.Shop,Paid=Money(paid)};
   foreach(var pair in cart) {
    var p=Need(d,pair.Key);if(pair.Value<1||pair.Value>p.Stock)throw new ArgumentException("المخزون غير كاف: "+p.Name);
    invoice.Lines.Add(new SaleLine{Code=p.Code,Name=p.Name,Qty=pair.Value,UnitCost=p.Cost,UnitPrice=p.Price,WarrantyDays=p.WarrantyDays});
   }
   if(invoice.Total>invoice.Paid)throw new ArgumentException("المبلغ المدفوع غير كاف.");
   if(invoice.Total>1000000000m)throw new ArgumentException("المجموع خارج الحدود.");
   foreach(var line in invoice.Lines)Need(d,line.Code).Stock-=line.Qty;
   d.Invoices.Add(invoice);return invoice;
  }
  public static bool OnDay(string s,DateTime day){DateTime dt;return DateTime.TryParse(s,null,DateTimeStyles.RoundtripKind,out dt)&&dt.Date==day.Date;}
  public static void AddExpense(PosData d,string label,decimal amount,DateTime now){if(Money(amount)<=0)throw new ArgumentException("المصروف يجب أن يكون موجبا.");d.Expenses.Add(new Expense{Label=Name(label),Amount=amount,Time=now.ToString("o")});}
  public static void AddRepair(PosData d,string customer,string phone,string device,string fault,decimal estimated,DateTime now){d.Repairs.Add(new Repair{Id=Guid.NewGuid().ToString("N").Substring(0,12),Time=now.ToString("o"),Customer=Name(customer),Phone=Name(phone,40),Device=Name(device),Fault=Name(fault,400),Status="OPEN",Estimated=Money(estimated)});}
  public static void CompleteRepair(PosData d,string id){var r=d.Repairs.SingleOrDefault(x=>x.Id==id);if(r==null||r.Status!="OPEN")throw new ArgumentException("الملف غير موجود أو مغلق.");r.Status="DONE";}
 }
 public sealed class Store {
  readonly XmlSerializer xml=new XmlSerializer(typeof(PosData));public readonly string Folder;readonly string file;
  public PosData Data {get;private set;}
  public Store(string path){Folder=path;Directory.CreateDirectory(path);file=Path.Combine(path,"pos-data.xml");if(File.Exists(file)){using(var fs=File.OpenRead(file))Data=(PosData)xml.Deserialize(fs);}else Data=new PosData();Validate(Data);}
  static void Validate(PosData d){
   if(d==null||d.Products==null||d.Invoices==null||d.Expenses==null||d.Repairs==null)throw new IOException("Invalid POS data. Restore a verified backup.");
   var keys=new HashSet<string>(StringComparer.Ordinal);
   foreach(var p in d.Products)if(p==null||p.Code!=Rules.Code(p.Code)||!keys.Add(p.Code)||p.Stock<0||p.Stock>1000000||p.Cost<0||p.Price<0)throw new IOException("Invalid or duplicate product record.");
   if(d.Invoices.Any(i=>i==null||i.Lines==null||i.Lines.Count==0||i.Lines.Any(l=>l==null||l.Qty<=0)))throw new IOException("Invalid invoice record.");
  }
  PosData Copy(){using(var ms=new MemoryStream()){xml.Serialize(ms,Data);ms.Position=0;return (PosData)xml.Deserialize(ms);}}
  public void Change(Action<PosData> action){
   var next=Copy();action(next);Validate(next);
   string temp=Path.Combine(Folder,"pos-"+Guid.NewGuid().ToString("N")+".tmp");
   try{
    using(var fs=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){xml.Serialize(fs,next);fs.Flush(true);}
    if(File.Exists(file))File.Replace(temp,file,Path.Combine(Folder,"pos-previous.xml"),true);else File.Move(temp,file);
    Data=next;
   }finally{if(File.Exists(temp))File.Delete(temp);}
  }
  public void Backup(string target){if(!File.Exists(file)){Change(d=>{});}File.Copy(file,target,false);}
 }
 public static class SelfTest {
  static int count;
  static void Check(bool ok,string label){if(!ok)throw new Exception(label);count++;}
  static void Reject(Action action,string label){bool blocked=false;try{action();}catch(ArgumentException){blocked=true;}Check(blocked,label);}
  public static string Run(){
   count=0;var folder=Path.Combine(Path.GetTempPath(),"AlostoraPOS-"+Guid.NewGuid().ToString("N"));try{
    var s=new Store(folder); var d=new DateTime(2026,12,31,14,30,0);
    Check(Rules.Code(" 0012345678905\r\n")=="0012345678905","scan terminator / leading zeros");
    Reject(()=>Rules.Code("00\t11"),"embedded control character");
    s.Change(x=>Rules.AddProduct(x,"0012345678905","Cable",3,100m,150m,30));
    s.Change(x=>Rules.AddProduct(x,"SKU-A","Case",2,200m,300m,0));
    Reject(()=>s.Change(x=>Rules.AddProduct(x," 0012345678905 ","Duplicate",1,1m,1m,0)),"duplicate barcode");
    Check(s.Data.Products.Count==2,"duplicate leaves data unchanged");
    var c=new Dictionary<string,int>(StringComparer.Ordinal);
    Rules.AddToCart(s.Data,c,"0012345678905\r");Rules.AddToCart(s.Data,c,"0012345678905");Rules.AddToCart(s.Data,c,"SKU-A");
    Check(c["0012345678905"]==2&&c["SKU-A"]==1,"multiple scans and products");
    Check(Rules.CartTotal(s.Data,c)==600m,"cart total");
    Reject(()=>Rules.AddToCart(s.Data,c,"UNKNOWN"),"unknown barcode");
    Reject(()=>Rules.SetQty(s.Data,c,"SKU-A",3),"out of stock");
    Reject(()=>s.Change(x=>Rules.Checkout(x,c,599m,d)),"underpayment");
    Check(s.Data.Invoices.Count==0&&s.Data.Products[0].Stock==3,"failed checkout no mutation");
    Invoice inv=null;s.Change(x=>inv=Rules.Checkout(x,c,1000m,d));
    Check(inv.Total==600m&&inv.Change==400m&&inv.Margin==200m,"sale snapshot and margin");
    Check(s.Data.Products[0].Stock==1&&s.Data.Products[1].Stock==1,"stock decremented");
    Check(inv.Lines[0].WarrantyDays==30,"warranty snapshot");
    Reject(()=>s.Change(x=>Rules.Checkout(x,c,1000m,d)),"oversell blocked");
    s.Change(x=>Rules.AddExpense(x,"Delivery",50m,d));
    Check(s.Data.Invoices.Where(i=>Rules.OnDay(i.Time,d)).Sum(i=>i.Margin)-s.Data.Expenses.Where(e=>Rules.OnDay(e.Time,d)).Sum(e=>e.Amount)==150m,"daily margin less expenses");
    s.Change(x=>Rules.AddRepair(x,"Test","000","Phone","Screen",1000m,d));
    string id=s.Data.Repairs[0].Id;s.Change(x=>Rules.CompleteRepair(x,id));
    Check(s.Data.Repairs[0].Status=="DONE","repair close");
    s.Change(x=>Rules.Restock(x,"0012345678905",4));
    var reopened=new Store(folder);Check(reopened.Data.Invoices.Count==1&&reopened.Data.Products[0].Stock==5&&reopened.Data.Expenses.Count==1&&reopened.Data.Repairs[0].Status=="DONE","persistence / reopen");
    Check(reopened.Data.Invoices[0].Lines[0].UnitCost==100m,"cost preserved");
    string backup=Path.Combine(folder,"backup.xml");s.Backup(backup);Check(File.Exists(backup),"backup");
    // Force save error before replacement and verify that in-memory and on-disk state remain unchanged.
    string blocked=Path.Combine(folder,"pos-previous.xml");if(File.Exists(blocked))File.Delete(blocked);Directory.CreateDirectory(blocked);
    bool failed=false;try{s.Change(x=>Rules.Restock(x,"0012345678905",1));}catch(IOException){failed=true;}catch(UnauthorizedAccessException){failed=true;}
    Check(failed&&s.Data.Products[0].Stock==5&&new Store(folder).Data.Products[0].Stock==5,"failed write leaves old state");
    return "PASS: "+count+" assertions (barcode, inventory, cart, checkout, warranty, expenses, repairs, atomic persistence, backup).";
   }finally{Directory.Delete(folder,true);}
  }
 }
}
