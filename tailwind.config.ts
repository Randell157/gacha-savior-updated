import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
    darkMode: ["class"],
    // Hover styles only where a device can really hover, so a tap doesn't leave them stuck on.
    future: { hoverOnlyWhenSupported: true },
    content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
  	extend: {
  		// Fonts come from next/font in src/app/layout.tsx as CSS variables.
  		fontFamily: {
  			sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
  			display: ['var(--font-display)', 'Georgia', 'serif']
  		},
  		// The Codex type scale for headings; body text uses Tailwind's own sizes (text-sm, text-base).
  		fontSize: {
  			hero: ['2.75rem', { lineHeight: '1.12', letterSpacing: '0.02em' }],
  			title: ['2.125rem', { lineHeight: '1.2', letterSpacing: '0.03em' }]
  		},
  		maxWidth: {
  			page: '73.75rem'
  		},
  		boxShadow: {
  			pop: 'var(--shadow-pop)'
  		},
  		colors: {
  			'ink-2': 'hsl(var(--ink-2) / <alpha-value>)',
  			gold: 'hsl(var(--gold) / <alpha-value>)',
  			art: 'hsl(var(--art-ground) / <alpha-value>)',
  			line: 'hsl(var(--line) / <alpha-value>)',
  			'danger-text': 'hsl(var(--danger-text) / <alpha-value>)',
  			rail: {
  				DEFAULT: 'hsl(var(--rail) / <alpha-value>)',
  				foreground: 'hsl(var(--rail-foreground) / <alpha-value>)',
  				muted: 'hsl(var(--rail-muted) / <alpha-value>)',
  				line: 'hsl(var(--rail-line) / <alpha-value>)',
  				gold: 'hsl(var(--rail-gold) / <alpha-value>)'
  			},
  			rarity: {
  				'5': 'var(--rarity-5)',
  				'4': 'var(--rarity-4)',
  				'3': 'var(--rarity-3)',
  				'5-text': 'var(--rarity-5-text)',
  				'4-text': 'var(--rarity-4-text)',
  				'3-text': 'var(--rarity-3-text)'
  			},
  			background: 'hsl(var(--background) / <alpha-value>)',
  			foreground: 'hsl(var(--foreground) / <alpha-value>)',
  			card: {
  				DEFAULT: 'hsl(var(--card) / <alpha-value>)',
  				foreground: 'hsl(var(--card-foreground) / <alpha-value>)'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover) / <alpha-value>)',
  				foreground: 'hsl(var(--popover-foreground) / <alpha-value>)'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary) / <alpha-value>)',
  				foreground: 'hsl(var(--primary-foreground) / <alpha-value>)'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary) / <alpha-value>)',
  				foreground: 'hsl(var(--secondary-foreground) / <alpha-value>)'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted) / <alpha-value>)',
  				foreground: 'hsl(var(--muted-foreground) / <alpha-value>)'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent) / <alpha-value>)',
  				foreground: 'hsl(var(--accent-foreground) / <alpha-value>)'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive) / <alpha-value>)',
  				foreground: 'hsl(var(--destructive-foreground) / <alpha-value>)'
  			},
  			border: 'hsl(var(--border) / <alpha-value>)',
  			input: 'hsl(var(--input) / <alpha-value>)',
  			ring: 'hsl(var(--ring) / <alpha-value>)',
  			chart: {
  				'1': 'hsl(var(--chart-1) / <alpha-value>)',
  				'2': 'hsl(var(--chart-2) / <alpha-value>)',
  				'3': 'hsl(var(--chart-3) / <alpha-value>)',
  				'4': 'hsl(var(--chart-4) / <alpha-value>)',
  				'5': 'hsl(var(--chart-5) / <alpha-value>)'
  			}
  		},
  		transitionTimingFunction: {
  			'out-strong': 'cubic-bezier(0.23, 1, 0.32, 1)',
  			drawer: 'cubic-bezier(0.32, 0.72, 0, 1)'
  		},
  		// The Wishes page: a 5★ row found from the chart flashes, then fades back.
  		keyframes: {
  			'wish-flash': {
  				from: { backgroundColor: 'var(--wish-flash)', boxShadow: 'inset 3px 0 0 var(--wish-flash-bar)' },
  				to: { backgroundColor: 'transparent', boxShadow: 'inset 3px 0 0 transparent' }
  			}
  		},
  		animation: {
  			'wish-flash': 'wish-flash 1.2s ease-out 0.15s both'
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		}
  	}
  },
  plugins: [animate],
};
export default config;
