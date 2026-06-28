const app = require("./app");

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`TOEIC server: http://localhost:${PORT}`);
  console.log(`Login:  http://localhost:${PORT}/index.html`);
  console.log(`Admin:  http://localhost:${PORT}/admin.html`);
  console.log(`Storage: ${require("./lib/storage").useSupabase ? "Supabase" : "local file"}`);
});
