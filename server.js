const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");

const app = express();
const PORT = 3000;


app.use(express.json());


app.use(express.static(__dirname));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));


const MEMBERS_FILE = "members.json";

function readMembers() {
    try {
        const data = fs.readFileSync(MEMBERS_FILE, "utf8");
        return JSON.parse(data);
    } catch (err) {
        return [];
    }
}


function writeMembers(members) {
    fs.writeFileSync(MEMBERS_FILE, JSON.stringify(members, null, 2), "utf8");
}

app.post("/api/register", (req, res) => {
    const { name, email, password } = req.body;

    let members = readMembers();

    const exists = members.find((m) => m.email === email);
    if (exists) {
        return res.status(400).json({ error: "Email already registered" });
    }

    const newMember = {
        id: Date.now().toString(),
        name,
        email,
        password,
    };
    members.push(newMember);
    writeMembers(members);

    res.json({
        message: "Registration successful",
        memberId: newMember.id,
        newMember,
    });
});

app.post("/api/login", (req, res) => {
    const { email, password } = req.body;

    const members = readMembers();
    const member = members.find(
        (m) => m.email === email && m.password === password
    );

    if (!member) {
        return res.status(401).json({ error: "Invalid email or password" });
    }

    res.json({ message: "Login successful", token: member.id, member });
});


app.get("/api/profile", (req, res) => {
    const authHeader = req.headers["authorization"];
    if (!authHeader) {
        return res.status(401).json({ error: "Not logged in" });
    }

    const token = authHeader.split(" ")[1];
    const members = readMembers();
    const member = members.find((m) => m.id === token);

    if (!member) {
        return res.status(404).json({ error: "Member not found" });
    }

    res.json({ id: member.id, name: member.name, email: member.email });
});


app.post("/api/logout", (req, res) => {
    res.json({ message: "Logged out successfully" });
});


const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "uploads/");
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + "-" + file.originalname;
        cb(null, uniqueName);
    },
});

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith("image/")) {
            cb(null, true);
        } else {
            cb(new Error("Only image files allowed!"), false);
        }
    },
});


app.post("/api/upload", upload.array("images", 10), (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: "No files uploaded" });
    }

    const files = req.files.map((file) => ({
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
    }));

    res.json({ message: "Upload successful", files });
});


app.get("/api/images", (req, res) => {
    fs.readdir("uploads", (err, files) => {
        if (err) {
            return res.status(500).json({ error: "Failed to load images" });
        }

        const images = files.map((filename) => {
            const filePath = path.join("uploads", filename);
            const stats = fs.statSync(filePath);

            return {
                filename,
                originalName: filename.split("-").slice(1).join("-"),
                size: stats.size,
            };
        });

        res.json(images);
    });
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
