import {
  Bangers,
  Bungee,
  Permanent_Marker,
  Russo_One,
  Fredoka,
  Righteous,
  Lilita_One,
  Black_Ops_One,
} from "next/font/google";
import type { FontOption } from "./types";

export const bangers = Bangers({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bangers",
  display: "swap",
});

export const bungee = Bungee({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bungee",
  display: "swap",
});

export const permanentMarker = Permanent_Marker({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-permanent-marker",
  display: "swap",
});

export const russoOne = Russo_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-russo-one",
  display: "swap",
});

export const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-fredoka",
  display: "swap",
});

export const righteous = Righteous({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-righteous",
  display: "swap",
});

export const lilitaOne = Lilita_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-lilita-one",
  display: "swap",
});

export const blackOpsOne = Black_Ops_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-black-ops-one",
  display: "swap",
});

export const captionFonts = [
  bangers,
  bungee,
  permanentMarker,
  russoOne,
  fredoka,
  righteous,
  lilitaOne,
  blackOpsOne,
];

export const fontVariableClasses = captionFonts
  .map((f) => f.variable)
  .join(" ");

export const FONT_OPTIONS: FontOption[] = [
  {
    id: "bangers",
    name: "Bangers",
    family: "var(--font-bangers)",
    variableClass: "--font-bangers",
  },
  {
    id: "bungee",
    name: "Bungee",
    family: "var(--font-bungee)",
    variableClass: "--font-bungee",
  },
  {
    id: "permanent-marker",
    name: "Permanent Marker",
    family: "var(--font-permanent-marker)",
    variableClass: "--font-permanent-marker",
  },
  {
    id: "russo-one",
    name: "Russo One",
    family: "var(--font-russo-one)",
    variableClass: "--font-russo-one",
  },
  {
    id: "fredoka",
    name: "Fredoka",
    family: "var(--font-fredoka)",
    variableClass: "--font-fredoka",
  },
  {
    id: "righteous",
    name: "Righteous",
    family: "var(--font-righteous)",
    variableClass: "--font-righteous",
  },
  {
    id: "lilita-one",
    name: "Lilita One",
    family: "var(--font-lilita-one)",
    variableClass: "--font-lilita-one",
  },
  {
    id: "black-ops-one",
    name: "Black Ops One",
    family: "var(--font-black-ops-one)",
    variableClass: "--font-black-ops-one",
  },
];
