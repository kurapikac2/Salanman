export default {
  server: { proxy: { "/api": "http://127.0.0.1:5189" } },
  build: {
    outDir: "server/wwwroot",
    assetsInlineLimit: 250000,
    modulePreload: false,
  },
};
