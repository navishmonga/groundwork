/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Flux Bento Color Tokens
        'bg-canvas': '#EFF2F6',
        'bg-card': '#FFFFFF',
        'bg-sidebar': '#14161A',
        'bg-dark-card': '#181B20',
        'accent-lime': '#CBF738',
        'accent-lime-hover': '#B8E625',
        'accent-lavender': '#B2B1FF',
        'accent-lavender-light': '#EAE9FF',
        'accent-charcoal': '#1E2126',
        'text-main': '#121417',
        'text-muted': '#747D8C',
        'text-light': '#FFFFFF',
        'text-light-muted': '#949BA6',
        'border-light': '#E3E6EC',
        'border-dark': '#242830',
        'status-warning': '#FF5C5C',

        // Backwards compatibility mappings
        'bg-dark': '#14161A',
        'bg-dark-alt': '#181B20',
        'bg-cream': '#EFF2F6',
        'bg-white': '#FFFFFF',
        'text-on-dark': '#FFFFFF',
        'text-on-dark-muted': '#949BA6',
        'text-on-light': '#121417',
        'text-on-light-muted': '#747D8C',
        'border-subtle-dark': '#242830',
        'border-subtle-light': '#E3E6EC',
      },
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        'card': '24px',
        'card-lg': '28px',
        'card-xl': '32px',
        'pill': '9999px',
      },
      boxShadow: {
        'card-soft': '0 4px 20px rgba(0, 0, 0, 0.03)',
        'card-hover': '0 12px 32px rgba(0, 0, 0, 0.07)',
        'dark-layer': '0 12px 36px rgba(0, 0, 0, 0.28)',
        'pill-active': '0 4px 14px rgba(0, 0, 0, 0.08)',
      }
    },
  },
  plugins: [],
}
