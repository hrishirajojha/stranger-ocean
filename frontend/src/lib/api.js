import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const TOKEN_KEY = "lts_token";

export const http = axios.create({ baseURL: API });
http.interceptors.request.use((c) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) c.headers["X-Stranger-Token"] = t;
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

export async function createIdentity() {
  const { data } = await http.post("/identity");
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
