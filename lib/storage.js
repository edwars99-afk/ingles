const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "data");
const CODES_FILE = path.join(DATA_DIR, "codes.json");

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const useSupabase = Boolean(supabaseUrl && supabaseKey);

let supabase = null;
let liveTyping = { value: "", phase: 1, updatedAt: null };
let receivedCodes = [];

if (useSupabase) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadLocalCodes() {
  ensureDataDir();
  if (!fs.existsSync(CODES_FILE)) {
    receivedCodes = [];
    return;
  }
  try {
    receivedCodes = JSON.parse(fs.readFileSync(CODES_FILE, "utf8"));
  } catch {
    receivedCodes = [];
  }
}

function saveLocalCodes() {
  ensureDataDir();
  fs.writeFileSync(CODES_FILE, JSON.stringify(receivedCodes, null, 2), "utf8");
}

function isValidCode(code) {
  return typeof code === "string" && /^[a-z0-9]{1,8}$/.test(code);
}

function makeEntry(code, status) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    code,
    time: new Date().toISOString(),
    status,
  };
}

async function getLiveTyping() {
  if (!useSupabase) return liveTyping;

  const { data } = await supabase
    .from("app_state")
    .select("value")
    .eq("key", "live_typing")
    .maybeSingle();

  return data?.value || { value: "", phase: 1, updatedAt: null };
}

async function setLiveTyping(value) {
  liveTyping = value;

  if (!useSupabase) return;

  await supabase.from("app_state").upsert({
    key: "live_typing",
    value,
  });
}

async function getCodes() {
  if (!useSupabase) {
    if (!receivedCodes.length) loadLocalCodes();
    return receivedCodes;
  }

  const { data, error } = await supabase
    .from("authorization_codes")
    .select("*")
    .order("time", { ascending: false })
    .limit(500);

  if (error) throw error;
  return data || [];
}

async function addCode(code, status) {
  const entry = makeEntry(code, status);

  if (!useSupabase) {
    if (!receivedCodes.length) loadLocalCodes();
    receivedCodes.unshift(entry);
    receivedCodes = receivedCodes.slice(0, 500);
    saveLocalCodes();
    return entry;
  }

  const { error } = await supabase.from("authorization_codes").insert(entry);
  if (error) throw error;
  return entry;
}

async function deleteCode(id) {
  if (!useSupabase) {
    if (!receivedCodes.length) loadLocalCodes();
    receivedCodes = receivedCodes.filter((item) => item.id !== id);
    saveLocalCodes();
    return;
  }

  const { error } = await supabase.from("authorization_codes").delete().eq("id", id);
  if (error) throw error;
}

async function deleteCodes(ids) {
  const idList = Array.isArray(ids) ? ids.filter(Boolean) : [];
  if (!idList.length) return;

  if (!useSupabase) {
    if (!receivedCodes.length) loadLocalCodes();
    receivedCodes = receivedCodes.filter((item) => !idList.includes(item.id));
    saveLocalCodes();
    return;
  }

  const { error } = await supabase.from("authorization_codes").delete().in("id", idList);
  if (error) throw error;
}

if (!useSupabase) loadLocalCodes();

module.exports = {
  isValidCode,
  getLiveTyping,
  setLiveTyping,
  getCodes,
  addCode,
  deleteCode,
  deleteCodes,
  useSupabase,
};
