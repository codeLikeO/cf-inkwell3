/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Roboto Flex Variable"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          '"Noto Sans CJK SC"',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        serif: [
          'ui-serif',
          '"Songti SC"',
          '"STSong"',
          '"SimSun"',
          'Georgia',
          'serif',
        ],
      },
      colors: {
        border: "hsl(var(--border))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: "hsl(var(--primary))",
        destructive: "hsl(var(--destructive))",
        muted: {
          foreground: "hsl(var(--muted-foreground))",
        },
        paper: {
          foreground: "hsl(var(--paper-foreground))",
        },
      },
      boxShadow: {
        book: "0 18px 40px -12px rgba(25, 25, 28, 0.24), 0 4px 12px -2px rgba(25, 25, 28, 0.12)",
        desk: "0 30px 80px -20px rgba(10, 10, 12, 0.45), 0 12px 28px -8px rgba(10, 10, 12, 0.25)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
