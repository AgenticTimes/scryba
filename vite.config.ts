import { defineConfig } from "vite";

// GitHub Pages + 自定义域名 scryba.dev:站点在根路径,CNAME 已就位
// 浏览器约束:Chrome/Edge/Safari 最新两个大版本(TASKS.md Global Constraints)
// → es2022 允许 top-level await(main.ts 的设备能力检测)
export default defineConfig({
  base: "/",
  build: {
    target: "es2022",
  },
});
