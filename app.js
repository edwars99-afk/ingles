const express = require("express");
const path = require("path");
const storage = require("./lib/storage");

const app = express();

app.use(express.json());

app.post("/api/login/typing", async (req, res) => {
  try {
    const { value, phase } = req.body;
    await storage.setLiveTyping({
      value: typeof value === "string" ? value.slice(0, 8) : "",
      phase: phase === 2 ? 2 : 1,
      updatedAt: new Date().toISOString(),
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.post("/api/login/submit", async (req, res) => {
  try {
    const { code, step } = req.body;

    if (!storage.isValidCode(code)) {
      return res.json({ ok: false, error: "Invalid Authorization Key format." });
    }

    if (step === "confirmed") {
      await storage.addCode(code, "Confirmado");
      await storage.setLiveTyping({ value: "", phase: 1, updatedAt: null });
      return res.json({ ok: true });
    }

    res.status(400).json({ ok: false, error: "Invalid step." });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get("/api/admin/codes", async (req, res) => {
  try {
    const host = req.get("host");
    const protocol = req.get("x-forwarded-proto") || req.protocol || "https";
    const codes = await storage.getCodes();
    const liveTyping = await storage.getLiveTyping();

    res.json({
      codes,
      liveTyping,
      studentLink: `${protocol}://${host}/index.html`,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/admin/codes/:id", async (req, res) => {
  try {
    await storage.deleteCode(req.params.id);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/admin/codes/delete", async (req, res) => {
  try {
    await storage.deleteCodes(req.body.ids);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

if (!process.env.VERCEL) {
  app.use(express.static(path.join(__dirname, "public")));
}

module.exports = app;
