import express, { Request, Response } from "express";
import session from "express-session";
import path from "path";

// นำเข้าข้อมูลเริ่มต้น (seed) และฟังก์ชันจัดการ ToDo (CRUD) แบบ in-memory
import { seedUsers, todoItems, addTodo, deleteTodo } from "./data/seed";

// นำเข้า middleware สำหรับ “ป้องกัน route” (ต้อง login ก่อนถึงเข้าได้)
import { requireLogin } from "./middleware/requireLogin";

const app = express();
const PORT = 3000;

/* ---------------------------
   Step 1: Basic Express setup
   ---------------------------
   1) รับข้อมูลจากฟอร์ม HTML (<form method="POST">) ผ่าน req.body
   2) ให้บริการไฟล์ static เช่น CSS/รูป จากโฟลเดอร์ public
   3) ตั้งค่า template engine เป็น EJS และกำหนดโฟลเดอร์ views
*/
app.use(express.urlencoded({ extended: true })); // ทำให้ req.body ใช้งานได้กับ form-urlencoded
app.use(express.static(path.join(process.cwd(), "public"))); // เสิร์ฟ /css/styles.css เป็นต้น
app.set("view engine", "ejs"); // ให้ res.render(...) ใช้ไฟล์ .ejs
app.set("views", path.join(process.cwd(), "views")); // โฟลเดอร์ที่เก็บไฟล์ ejs

/* ---------------------------
   Step 2: Session setup
   ---------------------------
   session คือการเก็บ “สถานะผู้ใช้” ฝั่ง server
   - หลัง login เราจะบันทึก userId/username ลงใน session
   - ต่อมา route ที่ protected จะเช็คจาก session ว่า login แล้วหรือยัง
*/
app.use(
  session({
    secret: "replace-with-a-strong-secret", // ใช้เซ็น session id (ควรเป็นค่าที่เดายากในงานจริง)
    resave: false, // ไม่บันทึก session ซ้ำถ้าไม่มีการเปลี่ยนแปลง
    saveUninitialized: false, // ไม่สร้าง session จนกว่าจะมีข้อมูลที่ต้องเก็บจริง ๆ
    cookie: {
      httpOnly: true, // ป้องกัน JS ฝั่ง client อ่าน cookie (ลดความเสี่ยง XSS)
      sameSite: "lax", // ลดความเสี่ยง CSRF ระดับหนึ่ง
      maxAge: 60 * 60 * 1000, // อายุ session cookie 1 ชั่วโมง (หน่วย ms)
    },
  })
);

/* -----------------------------------
   GET /  (หน้า login)
   -----------------------------------
   เราใช้ query string q เพื่อแสดง “ข้อความแจ้งเตือน”
   เช่น:
   - /?q=invalid     = username/password ผิด
   - /?q=need-login  = พยายามเข้า /todos ก่อน login
*/
app.get("/", (req: Request, res: Response) => {
  // อ่านค่า query ชื่อ q (ถ้าไม่มีให้เป็น string ว่าง)
  const q = (req.query.q ?? "").toString();

  // render หน้า index.ejs และส่งตัวแปร q เข้าไปให้ view ใช้แสดงข้อความ
  res.render("index", { q });
});

/* -----------------------------------
   Step 3: POST /login  (ตรวจสอบผู้ใช้)
   -----------------------------------
   - รับ username/password จากฟอร์ม
   - เช็คกับ seedUsers (ข้อมูลผู้ใช้เริ่มต้น)
   - ถ้าไม่ผ่าน -> redirect กลับไปหน้า / พร้อม q=invalid
   - ถ้าผ่าน -> เก็บข้อมูลลง session แล้ว redirect ไป /todos
*/
app.post("/login", (req: Request, res: Response) => {
  // รับค่าจากฟอร์ม (name="username", name="password")
  const username = (req.body.username ?? "").toString().trim();
  const password = (req.body.password ?? "").toString();

  // หา user จาก seedUsers ที่ username/password ตรงกัน
  const user = seedUsers.find(
    (u) => u.username === username && u.password === password
  );

  // ถ้าไม่เจอ user => login ไม่ผ่าน
  if (!user) return res.redirect("/?q=invalid");

  // ถ้า login ผ่าน: บันทึกสถานะ login ลง session
  // จากนี้ไป route ที่ protected สามารถเช็ค req.session.userId ได้
  req.session.userId = user.id;
  req.session.username = user.username;

  // ไปหน้ารายการ todo (route นี้ถูกป้องกันด้วย requireLogin)
  return res.redirect("/todos");
});

/* -----------------------------------
   Step 5: GET /todos (protected)
   -----------------------------------
   - requireLogin จะทำงานก่อนเสมอ
   - ถ้าไม่ login -> ถูก redirect กลับ /?q=need-login
   - ถ้า login แล้ว -> render list.ejs พร้อมส่ง items ไปแสดงผล
*/
app.get("/todos", requireLogin, (req: Request, res: Response) => {
  res.render("list", {
    listTitle: "Today", // ชื่อ list ที่แสดงบนหน้า
    items: todoItems, // รายการ todo (ใช้ร่วมกันทุก user ในแลบนี้)
    username: req.session.username, // แสดงชื่อผู้ใช้ที่ login อยู่
  });
});

/* -----------------------------------
   Step 5: POST /add (protected)
   -----------------------------------
   - รับค่า newItem จากฟอร์มเพิ่มรายการ
   - ถ้ามีข้อความ -> addTodo(...) เพิ่มเข้า todoItems
   - เสร็จแล้ว redirect กลับ /todos เพื่อ refresh หน้า
*/
app.post("/add", requireLogin, (req: Request, res: Response) => {
  const name = (req.body.newItem ?? "").toString().trim();

  // กันค่าว่าง
  if (name) addTodo(name);

  res.redirect("/todos");
});

/* -----------------------------------
   Step 5: POST /delete (protected)
   -----------------------------------
   - รับ id จาก checkbox (เช่น name="checkbox" value="<%= item.id %>")
   - แปลงเป็น number แล้วลบ
   - เสร็จแล้ว redirect กลับ /todos
*/
app.post("/delete", requireLogin, (req: Request, res: Response) => {
  const id = Number(req.body.checkbox);

  // กันค่าไม่ใช่ตัวเลข
  if (!Number.isNaN(id)) deleteTodo(id);

  res.redirect("/todos");
});

/* -----------------------------------
   Step 6: POST /logout (protected)
   -----------------------------------
   - ทำลาย session ทิ้ง (ล้างสถานะ login)
   - แล้ว redirect กลับหน้า login
*/
app.post("/logout", requireLogin, (req: Request, res: Response) => {
  req.session.destroy(() => res.redirect("/"));
});

/* -----------------------------------
   Start server
   -----------------------------------
*/
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});