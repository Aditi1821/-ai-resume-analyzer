const express = require("express");
const cors = require("cors");
const multer = require("multer");

const app = express();
const upload = multer({ dest: "uploads/" });

app.use(cors());

app.get("/", (req, res) => {
  res.send("Backend is running");
});

app.post("/upload", upload.single("resume"), (req, res) => {
  res.json({
    message: "Resume uploaded successfully",
    file: req.file.originalname,
  });
});

app.listen(5000, () => {
  console.log("Server running on port 5000");
});