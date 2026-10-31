import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const TOKEN_KEY = "lts_token";

export const http = axios.create({ baseURL: API });
http.interceptors.request.use((c) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) c.headers["X-Stranger-Token"] = t;
  if (localStorage.getItem("lts_test") === "1") c.headers["X-Test-Run"] = "1";
  return c;
});

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);

export const errMsg = (e, fallback = "Something went wrong. Please try again.") => {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d) && d[0]?.msg) return d[0].msg.replace("String should have", "Text should have");
  return fallback;
};

const deviceId = () => {
  let d = localStorage.getItem("lts_device");
  if (!d) { d = crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; localStorage.setItem("lts_device", d); }
  return d;
};

export async function createIdentity() {
  const { data } = await http.post("/identity", null, { headers: { "X-Device-Id": deviceId() } });
  setToken(data.token);
  return data;
}

export async function ensureIdentity() {
  if (getToken()) {
    try {
      const { data } = await http.get("/me");
      return data;
    } catch (e) {
      if (e?.response?.status !== 401) throw e;
    }
  }
  return createIdentity();
}
