import axios from "axios";

const api = axios.create({
  baseURL: "https://raven-hospitality.vercel.app/api",
  headers: {
    "Content-Type": "application/json"
  }
});

export default api;