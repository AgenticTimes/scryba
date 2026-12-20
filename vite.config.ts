import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages + 自定义域名 scryba.ai:站点在根路径,CNAME 已就位
export default defineConfig({
  plugins: [react()],
  base: "/",
});
