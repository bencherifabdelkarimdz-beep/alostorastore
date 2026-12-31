using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Printing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace AlostoraPos {
 static class Program {
  [STAThread] static void Main(string[] args) {
   if(args.Length>0&&args[0]=="--self-test"){
    string report=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"self-test-result.txt");
    try{string result=SelfTest.Run();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);result+="\r\n"+Window.UiSmoke();File.WriteAllText(report,result,Encoding.UTF8);Environment.Exit(0);}catch(Exception e){File.WriteAllText(report,e.ToString(),Encoding.UTF8);Environment.Exit(1);}return;
   }
   bool first;using(var mutex=new Mutex(true,@"Local\ALOSTORA_POS_MVP",out first)){
    if(!first){MessageBox.Show("ALOSTORA POS مفتوح بالفعل.");return;}
    Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
    try{Application.Run(new Window(new Store(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ALOSTORA","POS"))));}
    catch(Exception e){MessageBox.Show(e.Message,"ALOSTORA POS",MessageBoxButtons.OK,MessageBoxIcon.Error);}
   }
  }
 }
 sealed class Window:Form {
  readonly Store store; PosData D {get{return store.Data;}}
  readonly Dictionary<string,int> cart=new Dictionary<string,int>(StringComparer.Ordinal);
  readonly Color bg=Color.FromArgb(244,247,250), navy=Color.FromArgb(14,31,52), text=Color.FromArgb(21,43,63), muted=Color.FromArgb(85,105,123), accent=Color.FromArgb(0,117,118), line=Color.FromArgb(218,228,235);
  readonly Font font=new Font("Segoe UI",11);
  Panel content; FlowLayoutPanel nav; string currentPage="cashier"; TextBox scan; DataGridView cartGrid;Label status,total,units;Button pay;
  string Money(decimal v){return v.ToString("N2",CultureInfo.CurrentCulture)+" دج";}
  public Window(Store s){
   store=s;Text="ALOSTORA POS — Preview 1.0";StartPosition=FormStartPosition.CenterScreen;MinimumSize=new Size(1050,680);Size=new Size(1370,830);Font=font;BackColor=bg;AutoScaleMode=AutoScaleMode.Dpi;
   FormClosing+=(a,e)=>{if(cart.Count>0&&MessageBox.Show("توجد سلة غير محفوظة. إغلاق دون تسجيل البيع؟","ALOSTORA POS",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)e.Cancel=true;};
   var root=Table(2,1);FixedCol(root,220);PctCol(root,100);PctRow(root,100);Controls.Add(root);
   var sidebar=Table(1,4);sidebar.BackColor=navy;sidebar.Padding=new Padding(12);PctCol(sidebar,100);FixedRow(sidebar,86);FixedRow(sidebar,42);PctRow(sidebar,100);FixedRow(sidebar,60);Add(root,sidebar,0,0);
   var brand=Label("ALOSTORA\nPOS",23,true,Color.White,false);brand.TextAlign=ContentAlignment.MiddleLeft;Add(sidebar,brand,0,0);
   Add(sidebar,Label("نقطة البيع وإدارة المحل",11,true,Color.FromArgb(155,194,209)),0,1);
   nav=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true,BackColor=navy};Add(sidebar,nav,0,2);
   Nav("home","◉  لوحة القيادة");Nav("cashier","▣  نقطة البيع");Nav("stock","▤  المخزون والباركود");Nav("invoices","≡  الإيصالات");Nav("expenses","◈  المصاريف");Nav("repairs","⚙  الصيانة والضمان");Nav("settings","☰  الإعدادات والنسخ");
   var owner=Label("برمجة الأستاذ\nبن شريف عبد الكريم",10,true,Color.FromArgb(235,120,113));owner.BorderStyle=BorderStyle.FixedSingle;owner.TextAlign=ContentAlignment.MiddleCenter;Add(sidebar,owner,0,3);
   var body=Table(1,3);PctCol(body,100);FixedRow(body,62);PctRow(body,100);FixedRow(body,38);Add(root,body,1,0);
   var top=Table(2,1);top.BackColor=Color.White;top.Padding=new Padding(18,0,18,0);PctCol(top,60);PctCol(top,40);PctRow(top,100);Add(body,top,0,0);
   var title=Label("ALOSTORA POS",17,true,navy,false);title.TextAlign=ContentAlignment.MiddleLeft;Add(top,title,0,0);
   Add(top,Label("نسخة أولية للاختبار  •  "+DateTime.Now.ToString("yyyy-MM-dd"),11,true,muted),1,0);
   content=new Panel{Dock=DockStyle.Fill,Padding=new Padding(18),BackColor=bg};Add(body,content,0,1);
   var footer=Label("حفظ محلي على هذا الجهاز  |  لا اتصال ببوابة دفع  |  "+store.Folder,9,false,muted,false);footer.Padding=new Padding(12,0,0,0);Add(body,footer,0,2);
   ShowPage("cashier");
  }
  TableLayoutPanel Table(int columns,int rows){return new TableLayoutPanel{ColumnCount=columns,RowCount=rows,Dock=DockStyle.Fill,Margin=new Padding(0),Padding=new Padding(0),BackColor=Color.Transparent};}
  void FixedRow(TableLayoutPanel t,int h){t.RowStyles.Add(new RowStyle(SizeType.Absolute,h));}
  void PctRow(TableLayoutPanel t,float h){t.RowStyles.Add(new RowStyle(SizeType.Percent,h));}
  void FixedCol(TableLayoutPanel t,int w){t.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute,w));}
  void PctCol(TableLayoutPanel t,float w){t.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,w));}
  void Add(TableLayoutPanel t,Control c,int x,int y){c.Dock=DockStyle.Fill;t.Controls.Add(c,x,y);}
  Label Label(string s,int size=11,bool bold=false,Color? color=null,bool rtl=true){
   return new Label{Text=s,Dock=DockStyle.Fill,Font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular),ForeColor=color??text,BackColor=Color.Transparent,TextAlign=rtl?ContentAlignment.MiddleRight:ContentAlignment.MiddleLeft,RightToLeft=rtl?RightToLeft.Yes:RightToLeft.No,AutoEllipsis=true};
  }
  TextBox Field(string v="",int size=13,bool rtl=false){return new TextBox{Text=v,Font=new Font("Segoe UI",size),BackColor=Color.White,ForeColor=text,BorderStyle=BorderStyle.FixedSingle,Margin=new Padding(5,8,5,8),Dock=DockStyle.Fill,RightToLeft=rtl?RightToLeft.Yes:RightToLeft.No};}
  Button Btn(string label,Action action,bool primary=false){
   var b=new Button{Text=label,Height=42,FlatStyle=FlatStyle.Flat,Font=new Font("Segoe UI",11,FontStyle.Bold),BackColor=primary?accent:Color.White,ForeColor=primary?Color.White:text,Cursor=Cursors.Hand,Margin=new Padding(4),UseVisualStyleBackColor=false};
   b.FlatAppearance.BorderColor=primary?accent:line;b.Click+=(a,e)=>Safe(action);return b;
  }
  void Nav(string key,string label){var b=Btn(label,()=>ShowPage(key));b.Tag=key;b.Width=187;b.Height=48;b.TextAlign=ContentAlignment.MiddleRight;b.BackColor=navy;b.ForeColor=Color.White;b.FlatAppearance.BorderColor=navy;nav.Controls.Add(b);}
  void Safe(Action action){try{action();}catch(Exception e){MessageBox.Show(this,e.Message,"ALOSTORA POS",MessageBoxButtons.OK,MessageBoxIcon.Warning);}}
  void Notice(string s){MessageBox.Show(this,s,"ALOSTORA POS",MessageBoxButtons.OK,MessageBoxIcon.Information);}
  void FocusScan(){if(scan!=null&&!scan.IsDisposed){scan.Focus();scan.SelectAll();}}
  void ShowPage(string key){
   currentPage=key;foreach(Button b in nav.Controls.OfType<Button>()){bool on=(string)b.Tag==key;b.BackColor=on?accent:navy;b.FlatAppearance.BorderColor=b.BackColor;}
   foreach(var c in content.Controls.Cast<Control>().ToArray()){content.Controls.Remove(c);c.Dispose();}scan=null;
   if(key=="cashier")Cashier();else if(key=="home")Dashboard();else if(key=="stock")Stock();else if(key=="invoices")Invoices();else if(key=="expenses")Expenses();else if(key=="repairs")Repairs();else Settings();
   if(scan!=null){if(IsHandleCreated)BeginInvoke((MethodInvoker)(()=>FocusScan()));else Shown+=(a,e)=>FocusScan();}
  }
  DataGridView Grid(params string[] headers){
   var g=new DataGridView{Dock=DockStyle.Fill,BackgroundColor=Color.White,BorderStyle=BorderStyle.FixedSingle,ReadOnly=true,AllowUserToAddRows=false,AllowUserToDeleteRows=false,AllowUserToResizeRows=false,RowHeadersVisible=false,SelectionMode=DataGridViewSelectionMode.FullRowSelect,MultiSelect=false,AutoSizeColumnsMode=DataGridViewAutoSizeColumnsMode.Fill,EnableHeadersVisualStyles=false,ColumnHeadersHeight=37,GridColor=line,Font=new Font("Segoe UI",11),RowTemplate={Height=36}};
   g.DefaultCellStyle.BackColor=Color.White;g.DefaultCellStyle.ForeColor=text;g.DefaultCellStyle.SelectionBackColor=Color.FromArgb(215,240,240);g.DefaultCellStyle.SelectionForeColor=text;g.AlternatingRowsDefaultCellStyle.BackColor=Color.FromArgb(248,251,252);g.ColumnHeadersDefaultCellStyle.BackColor=navy;g.ColumnHeadersDefaultCellStyle.ForeColor=Color.White;g.ColumnHeadersDefaultCellStyle.Font=new Font("Segoe UI",10,FontStyle.Bold);
   for(int i=0;i<headers.Length;i++)g.Columns.Add("c"+i,headers[i]);return g;
  }
  Panel Card(){return new Panel{Dock=DockStyle.Fill,BackColor=Color.White,BorderStyle=BorderStyle.FixedSingle,Padding=new Padding(13),Margin=new Padding(6)};}
  TableLayoutPanel Screen(string title,string desc,int rows=3){
   var t=Table(1,rows);PctCol(t,100);FixedRow(t,46);FixedRow(t,33);content.Controls.Add(t);Add(t,Label(title,23,true,navy),0,0);Add(t,Label(desc,11,false,muted),0,1);return t;
  }
  FlowLayoutPanel Bar(TableLayoutPanel t,int row){var f=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.RightToLeft,WrapContents=false,AutoScroll=true};Add(t,f,0,row);return f;}
  void Action(FlowLayoutPanel bar,string s,Action a,bool primary=false,int width=150){var b=Btn(s,a,primary);b.Width=width;bar.Controls.Add(b);}
  string[] Prompt(string title,string[] labels,string[] values){
   using(var dlg=new Form{Text=title,StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false,ShowInTaskbar=false,BackColor=bg,Font=font,ClientSize=new Size(560,Math.Min(650,70+53*labels.Length))}){
    var t=Table(2,labels.Length+1);t.Padding=new Padding(12);PctCol(t,65);PctCol(t,35);dlg.Controls.Add(t);var fields=new List<TextBox>();
    for(int i=0;i<labels.Length;i++){FixedRow(t,53);var box=Field(values[i]);box.MaxLength=i==0?400:400;fields.Add(box);Add(t,box,0,i);Add(t,Label(labels[i],11,true),1,i);}
    PctRow(t,100);var ok=Btn("حفظ / تأكيد",()=>{dlg.DialogResult=DialogResult.OK;dlg.Close();},true);var cancel=Btn("إلغاء",()=>{dlg.DialogResult=DialogResult.Cancel;dlg.Close();});Add(t,ok,0,labels.Length);Add(t,cancel,1,labels.Length);dlg.CancelButton=cancel;
    // Do not make Enter submit the form: a keyboard-wedge scanner ends a scan with Enter.
    for(int j=0;j<fields.Count;j++){int k=j;fields[j].KeyDown+=(a,e)=>{if(e.KeyCode==Keys.Enter){e.SuppressKeyPress=true;e.Handled=true;if(k+1<fields.Count)fields[k+1].Focus();}};}
    dlg.Shown+=(a,e)=>fields[0].Focus();return dlg.ShowDialog(this)==DialogResult.OK?fields.Select(f=>f.Text).ToArray():null;
   }
  }
  void Cashier(){
   var t=Screen("نقطة البيع","امسح الباركود بقارئ USB/HID أو اكتب الرمز ثم Enter. الإضافة للسلة لا تسجل بيعاً.",5);
   FixedRow(t,58);PctRow(t,100);FixedRow(t,42);
   var scanRow=Table(3,1);PctCol(scanRow,100);FixedCol(scanRow,130);FixedCol(scanRow,140);PctRow(scanRow,100);Add(t,scanRow,0,2);
   scan=Field("",21);scan.MaxLength=128;scan.AccessibleName="Barcode scan";Add(scanRow,scan,0,0);
   var add=Btn("إضافة للسلة",ScanItem,true);Add(scanRow,add,1,0);Add(scanRow,Label("الباركود / SKU",12,true),2,0);
   scan.KeyDown+=(a,e)=>{if(e.KeyCode==Keys.Enter){e.SuppressKeyPress=true;e.Handled=true;ScanItem();}};
   var split=Table(2,1);PctCol(split,68);PctCol(split,32);PctRow(split,100);Add(t,split,0,3);
   var left=Card();Add(split,left,0,0);var lt=Table(1,2);PctCol(lt,100);PctRow(lt,100);FixedRow(lt,48);left.Controls.Add(lt);
   cartGrid=Grid("الباركود","المنتج","الكمية","سعر الوحدة","المجموع");Add(lt,cartGrid,0,0);
   var actions=Bar(lt,1);Action(actions,"حذف السلة",()=>{if(cart.Count>0&&MessageBox.Show("إفراغ السلة؟","ALOSTORA",MessageBoxButtons.YesNo)==DialogResult.Yes){cart.Clear();RenderCart();}FocusScan();},false,120);
   Action(actions,"حذف السطر",()=>{if(cartGrid.CurrentRow!=null){cart.Remove((string)cartGrid.CurrentRow.Tag);RenderCart();}FocusScan();},false,120);
   Action(actions,"تعديل الكمية",()=>{if(cartGrid.CurrentRow==null)return;var code=(string)cartGrid.CurrentRow.Tag;var f=Prompt("الكمية",new[]{"الكمية"},new[]{cart[code].ToString()});if(f!=null){Rules.SetQty(D,cart,code,Rules.Whole(f[0]));RenderCart();}FocusScan();},false,130);
   var right=Card();Add(split,right,1,0);var rt=Table(1,6);PctCol(rt,100);FixedRow(rt,43);FixedRow(rt,75);FixedRow(rt,41);PctRow(rt,100);FixedRow(rt,63);FixedRow(rt,48);right.Controls.Add(rt);
   Add(rt,Label("المبلغ الإجمالي",14,true,muted),0,0);total=Label("",29,true,accent);Add(rt,total,0,1);units=Label("",12,true,muted);Add(rt,units,0,2);
   Add(rt,Label("تأكد من المنتجات والكمية ثم سجل المبلغ المستلم. المخزون يخصم عند تأكيد البيع فقط.",11,false,muted),0,3);
   pay=Btn("تأكيد الدفع النقدي",Checkout,true);Add(rt,pay,0,4);Add(rt,Btn("إدارة المنتجات",()=>ShowPage("stock")),0,5);
   status=Label("جاهز لاستقبال الباركود",11,true,accent);Add(t,status,0,4);RenderCart();
  }
  void ScanItem(){try{Rules.AddToCart(D,cart,scan.Text);status.Text="تمت إضافة: "+Rules.Need(D,scan.Text).Name;status.ForeColor=accent;scan.Clear();RenderCart();}catch(Exception e){status.Text=e.Message;status.ForeColor=Color.FromArgb(174,46,48);}FocusScan();}
  void RenderCart(){
   if(cartGrid==null||cartGrid.IsDisposed)return;cartGrid.Rows.Clear();
   foreach(var entry in cart){var p=Rules.Need(D,entry.Key);int r=cartGrid.Rows.Add(p.Code,p.Name,entry.Value,Money(p.Price),Money(p.Price*entry.Value));cartGrid.Rows[r].Tag=p.Code;}
   total.Text=Money(Rules.CartTotal(D,cart));units.Text=cart.Values.Sum()+" قطعة";pay.Enabled=cart.Count>0;
  }
  void Checkout(){
   if(cart.Count==0)return;decimal due=Rules.CartTotal(D,cart);
   var f=Prompt("استلام المبلغ — "+Money(due),new[]{"المبلغ المستلم (دج)"},new[]{due.ToString("0.##",CultureInfo.CurrentCulture)});if(f==null)return;
   decimal received=Rules.Money(f[0]);if(received<due)throw new ArgumentException("المبلغ المستلم أقل من الإجمالي.");
   if(MessageBox.Show(this,"الإجمالي: "+Money(due)+"\nالمستلم: "+Money(received)+"\nالباقي: "+Money(received-due)+"\nتسجيل البيع وخصم المخزون؟","ALOSTORA POS",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
   Invoice inv=null;store.Change(d=>inv=Rules.Checkout(d,cart,received,DateTime.Now));cart.Clear();RenderCart();status.Text="تم تسجيل البيع: "+inv.Id;
   Receipt(inv);FocusScan();
  }
  void Stock(){
   var t=Screen("المخزون والباركود","امسح الرمز للعثور على المنتج أو أضف سلعة جديدة. الرمز يحتفظ بالأصفار الأولى.",5);FixedRow(t,55);FixedRow(t,52);PctRow(t,100);
   var top=Table(3,1);PctCol(top,100);FixedCol(top,120);FixedCol(top,120);PctRow(top,100);Add(t,top,0,2);scan=Field("",17);scan.MaxLength=128;scan.AccessibleName="Barcode search";Add(top,scan,0,0);
   var grid=Grid("الباركود","المنتج","الكمية","تكلفة الوحدة","سعر البيع","الضمان (يوم)");foreach(var p in D.Products.OrderBy(x=>x.Name)){int r=grid.Rows.Add(p.Code,p.Name,p.Stock,Money(p.Cost),Money(p.Price),p.WarrantyDays);grid.Rows[r].Tag=p.Code;}
   Action search=()=>{var p=Rules.Find(D,scan.Text);if(p==null){Notice("الباركود غير مسجل. اضغط إضافة منتج لتسجيله.");FocusScan();return;}var row=grid.Rows.Cast<DataGridViewRow>().First(r=>(string)r.Tag==p.Code);grid.ClearSelection();grid.CurrentCell=row.Cells[0];row.Selected=true;FocusScan();};
   Add(top,Btn("بحث بالرمز",search,true),1,0);Add(top,Label("الباركود",12,true),2,0);scan.KeyDown+=(a,e)=>{if(e.KeyCode==Keys.Enter){e.SuppressKeyPress=true;e.Handled=true;Safe(search);}};
   var b=Bar(t,3);
   Action(b,"إضافة منتج",()=>{var f=Prompt("منتج جديد",new[]{"الباركود / SKU","اسم المنتج","الكمية","تكلفة الوحدة","سعر البيع","مدة الضمان بالأيام"},new[]{scan.Text,"","0","0","0","0"});if(f==null)return;store.Change(d=>Rules.AddProduct(d,f[0],f[1],Rules.Whole(f[2]),Rules.Money(f[3]),Rules.Money(f[4]),Rules.Whole(f[5],0,3650)));ShowPage("stock");},true);
   Action(b,"إدخال مخزون",()=>{if(grid.CurrentRow==null)return;string code=(string)grid.CurrentRow.Tag;var f=Prompt("كمية واردة",new[]{"الكمية"},new[]{"1"});if(f==null)return;store.Change(d=>Rules.Restock(d,code,Rules.Whole(f[0],1)));ShowPage("stock");});
   Action(b,"تعديل السعر",()=>{if(grid.CurrentRow==null)return;string code=(string)grid.CurrentRow.Tag;var p=Rules.Need(D,code);var f=Prompt("تعديل سعر البيع",new[]{"السعر الجديد"},new[]{p.Price.ToString(CultureInfo.CurrentCulture)});if(f==null)return;store.Change(d=>Rules.Need(d,code).Price=Rules.Money(f[0]));ShowPage("stock");});
   Action(b,"عرض الكل",()=>{scan.Clear();grid.ClearSelection();FocusScan();},false,120);
   Add(t,grid,0,4);
  }
  void Dashboard(){
   var t=Screen("لوحة القيادة","ملخص اليوم حسب المبيعات النقدية المسجلة وتكاليف المنتجات والمصاريف المسجلة.");PctRow(t,100);
   var day=DateTime.Today;var sales=D.Invoices.Where(i=>Rules.OnDay(i.Time,day)).ToList();decimal revenue=sales.Sum(i=>i.Total), margin=sales.Sum(i=>i.Margin), spent=D.Expenses.Where(e=>Rules.OnDay(e.Time,day)).Sum(e=>e.Amount);
   var cards=Table(2,3);PctCol(cards,50);PctCol(cards,50);PctRow(cards,33.3f);PctRow(cards,33.3f);PctRow(cards,33.4f);Add(t,cards,0,2);
   Metric(cards,0,0,"مبيعات اليوم",Money(revenue));Metric(cards,1,0,"هامش المبيعات",Money(margin));Metric(cards,0,1,"المصاريف المسجلة",Money(spent));Metric(cards,1,1,"الهامش بعد المصاريف",Money(margin-spent));Metric(cards,0,2,"عدد عمليات البيع اليوم",sales.Count.ToString());Metric(cards,1,2,"المنتجات قليلة المخزون (≤ 3)",D.Products.Count(p=>p.Stock<=3).ToString());
  }
  void Metric(TableLayoutPanel parent,int x,int y,string name,string value){var c=Card();Add(parent,c,x,y);var t=Table(1,2);PctCol(t,100);FixedRow(t,45);PctRow(t,100);c.Controls.Add(t);Add(t,Label(name,13,true,muted),0,0);Add(t,Label(value,28,true,accent),0,1);}
  void Invoices(){
   var t=Screen("الإيصالات","الإيصالات المسجلة محلياً مع تفاصيل السلعة والضمان المحفوظ عند البيع.",4);FixedRow(t,52);PctRow(t,100);var b=Bar(t,2);var g=Grid("رقم الإيصال","التاريخ","عدد القطع","الإجمالي","المستلم","الباقي");
   foreach(var i in D.Invoices.AsEnumerable().Reverse()){int row=g.Rows.Add(i.Id,i.Time.Substring(0,Math.Min(19,i.Time.Length)),i.Lines.Sum(l=>l.Qty),Money(i.Total),Money(i.Paid),Money(i.Change));g.Rows[row].Tag=i.Id;}
   Action(b,"عرض / طباعة",()=>{if(g.CurrentRow!=null)Receipt(D.Invoices.Single(i=>i.Id==(string)g.CurrentRow.Tag));},true);Add(t,g,0,3);
  }
  void Expenses(){
   var t=Screen("المصاريف اليومية","تسجيل المصاريف النقدية للمحل؛ تظهر في ملخص اليوم.",4);FixedRow(t,52);PctRow(t,100);var b=Bar(t,2);var g=Grid("التاريخ","الوصف","المبلغ");
   foreach(var e in D.Expenses.AsEnumerable().Reverse())g.Rows.Add(e.Time.Substring(0,Math.Min(19,e.Time.Length)),e.Label,Money(e.Amount));
   Action(b,"مصروف جديد",()=>{var f=Prompt("مصروف جديد",new[]{"الوصف","المبلغ (دج)"},new[]{"","0"});if(f==null)return;store.Change(d=>Rules.AddExpense(d,f[0],Rules.Money(f[1]),DateTime.Now));ShowPage("expenses");},true);Add(t,g,0,3);
  }
  void Repairs(){
   var t=Screen("الصيانة والضمان","متابعة طلبات الصيانة. مدة ضمان السلع محفوظة على الإيصال؛ لا تحسب تقديرات الصيانة كمبيعات.",4);FixedRow(t,52);PctRow(t,100);var b=Bar(t,2);var g=Grid("المرجع","الزبون","الهاتف","الجهاز","العطل","التقدير (دج)","الحالة");
   foreach(var r in D.Repairs.AsEnumerable().Reverse()){int n=g.Rows.Add(r.Id,r.Customer,r.Phone,r.Device,r.Fault,Money(r.Estimated),r.Status=="DONE"?"منجز":"مفتوح");g.Rows[n].Tag=r.Id;}
   Action(b,"استقبال جهاز",()=>{var f=Prompt("بطاقة صيانة",new[]{"اسم الزبون","الهاتف","الجهاز","العطل","التكلفة التقديرية"},new[]{"","","","","0"});if(f==null)return;store.Change(d=>Rules.AddRepair(d,f[0],f[1],f[2],f[3],Rules.Money(f[4]),DateTime.Now));ShowPage("repairs");},true);
   Action(b,"إنهاء الصيانة",()=>{if(g.CurrentRow==null)return;string id=(string)g.CurrentRow.Tag;store.Change(d=>Rules.CompleteRepair(d,id));ShowPage("repairs");});Add(t,g,0,3);
  }
  void Settings(){
   var t=Screen("الإعدادات والنسخ الاحتياطي","POS مستقل عن بيانات GSM FLEXY. احفظ النسخ الاحتياطية في مكان خاص.",4);FixedRow(t,55);PctRow(t,100);var b=Bar(t,2);
   Action(b,"اسم المحل",()=>{var f=Prompt("اسم المحل على الإيصالات",new[]{"اسم المحل"},new[]{D.Shop});if(f==null)return;store.Change(d=>d.Shop=Rules.Name(f[0],80));ShowPage("settings");},true);
   Action(b,"نسخ احتياطي",()=>{using(var d=new SaveFileDialog{Filter="XML|*.xml",FileName="AlostoraPOS-backup-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".xml",OverwritePrompt=false}){if(d.ShowDialog(this)==DialogResult.OK){store.Backup(d.FileName);Notice("تم حفظ النسخة الاحتياطية.");}}});
   var c=Card();Add(t,c,0,3);var details=Label("اسم المحل: "+D.Shop+"\n\nمجلد البيانات: "+store.Folder+"\n\nقارئ الباركود: USB أو Bluetooth بوضع لوحة المفاتيح (HID) مع لاحقة Enter. اختر حقل الباركود قبل المسح.\n\nالطباعة: اختر تعريف الطابعة المثبت في Windows ومقاس 58/80 مم. الطابعة الفعلية تحتاج الاختبار.\n\nالنسخة أولية؛ ليست نظام فواتير جبائية معتمداً ولا نسخة تجارية محمية بترخيص.",13,false,text,false);details.TextAlign=ContentAlignment.TopLeft;details.AutoEllipsis=false;c.Controls.Add(details);
  }
  List<string> ReceiptRows(Invoice i){
   var rows=new List<string>{String.IsNullOrEmpty(i.Shop)?D.Shop:i.Shop,"ALOSTORA POS — إيصال بيع","رقم: "+i.Id,"التاريخ: "+i.Time.Substring(0,Math.Min(19,i.Time.Length)),"------------------------------"};
   foreach(var l in i.Lines){rows.Add(l.Name);rows.Add(l.Qty+" × "+Money(l.UnitPrice)+" = "+Money(l.Total));if(l.WarrantyDays>0)rows.Add("مدة الضمان: "+l.WarrantyDays+" يوم من تاريخ البيع");}
   rows.Add("------------------------------");rows.Add("الإجمالي: "+Money(i.Total));rows.Add("المستلم: "+Money(i.Paid));rows.Add("الباقي: "+Money(i.Change));rows.Add("شكراً لزيارتكم");rows.Add("إيصال داخلي — نسخة اختبار");return rows;
  }
  void Receipt(Invoice i){
   using(var d=new Form{Text="إيصال البيع — "+i.Id,StartPosition=FormStartPosition.CenterParent,Size=new Size(470,615),MinimumSize=new Size(430,450),BackColor=bg,Font=font}){
    var t=Table(1,2);PctCol(t,100);PctRow(t,100);FixedRow(t,65);d.Controls.Add(t);
    var preview=new RichTextBox{ReadOnly=true,BackColor=Color.White,ForeColor=text,Font=new Font("Segoe UI",12),RightToLeft=RightToLeft.Yes,BorderStyle=BorderStyle.FixedSingle,Text=String.Join(Environment.NewLine,ReceiptRows(i)),Margin=new Padding(12)};Add(t,preview,0,0);
    var bar=Bar(t,1);Action(bar,"طباعة 80 مم",()=>Print(i,315),true,135);Action(bar,"طباعة 58 مم",()=>Print(i,228),false,135);Action(bar,"إغلاق",()=>d.Close(),false,100);d.ShowDialog(this);
   }
  }
  public static string UiSmoke(){
   string dir=Path.Combine(Path.GetTempPath(),"AlostoraPOS-UI-"+Guid.NewGuid().ToString("N"));
   try {
    var s=new Store(dir);s.Change(d=>Rules.AddProduct(d,"000123","Scan test",2,20m,35m,90));
    using(var w=new Window(s)){
      w.scan.Text="000123";var key=new KeyEventArgs(Keys.Enter);
      typeof(Control).GetMethod("OnKeyDown",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic).Invoke(w.scan,new object[]{key});
      if(!key.SuppressKeyPress||w.cart.Count!=1||w.cart["000123"]!=1||w.cartGrid.Rows.Count!=1||w.scan.Text!="")throw new Exception("Barcode Enter UI smoke failed");
      if(s.Data.Invoices.Count!=0||s.Data.Products[0].Stock!=2)throw new Exception("Scan committed a sale");
      w.scan.Text="UNKNOWN";w.ScanItem();if(w.cart.Count!=1||w.cart["000123"]!=1)throw new Exception("Unknown scan mutated cart");
      foreach(var page in new[]{"home","stock","invoices","expenses","repairs","settings","cashier"})w.ShowPage(page);
      if(w.cart["000123"]!=1||w.cartGrid.Rows.Count!=1)throw new Exception("Cart lost across page switching");
      w.cart.Clear();
    }
    return "PASS: WinForms controls constructed, simulated scanner Enter, unknown code blocked, no checkout on scan, all seven pages constructed, cart retained.";
   }finally{Directory.Delete(dir,true);}
  }
  void Print(Invoice inv,int width){
   using(var doc=new PrintDocument())using(var dlg=new PrintDialog()){
    doc.DocumentName="ALOSTORA POS "+inv.Id;doc.DefaultPageSettings.PaperSize=new PaperSize("Thermal",width,1000);doc.DefaultPageSettings.Margins=new Margins(10,10,10,10);
    var rows=ReceiptRows(inv);int cursor=0;doc.BeginPrint+=(a,e)=>cursor=0;
    doc.PrintPage+=(a,e)=>{using(var f=new Font("Segoe UI",9))using(var fmt=new StringFormat(StringFormatFlags.DirectionRightToLeft)){fmt.Alignment=StringAlignment.Near;float y=e.MarginBounds.Top;float w=Math.Min(e.MarginBounds.Width,width-20);float x=e.MarginBounds.Left;if(w<30)throw new InvalidOperationException("Printer page width too small.");
      while(cursor<rows.Count){float h=e.Graphics.MeasureString(rows[cursor],f,(int)w,fmt).Height+4;if(y+h>e.MarginBounds.Bottom&&y>e.MarginBounds.Top)break;e.Graphics.DrawString(rows[cursor],f,Brushes.Black,new RectangleF(x,y,w,h),fmt);y+=h;cursor++;}e.HasMorePages=cursor<rows.Count;}};
    dlg.Document=doc;dlg.UseEXDialog=true;if(dlg.ShowDialog(this)==DialogResult.OK)doc.Print();
   }
  }
 }
}
