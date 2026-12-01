/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Pretendard', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'Roboto', 'sans-serif'],
      },
      colors: {
        lumie: {
          dark: '#3D2B1F',        // 딥 모카 다크 브라운
          medium: '#5A3E2B',      // 모카 미디엄 브라운
          camel: '#B85D19',       // 웜 카멜
          terracotta: '#C87D55',  // 테라코타
          cream: '#FDFBF7',       // 크림 베이지 배경
          border: '#E8DFD1',      // 크림 보더
          soft: '#F5EFEB',        // 크림 소프트 박스
          text: '#2C1D11',        // 딥 브라운 텍스트
          muted: '#6E5D4F',       // 뮤트 브라운
          coral: '#E07A5F',       // 코랄 오렌지
          gold: '#DDA15E',        // 골드 옐로우
          sage: '#52B788',        // 세이지 그린
          sky: '#4EA8DE',         // 스카이 블루
        },
      },
    },
  },
  plugins: [],
}
