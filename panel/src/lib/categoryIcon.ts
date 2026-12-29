import {
  BookOpen,
  Car,
  CircleDollarSign,
  Clapperboard,
  Dumbbell,
  Gift,
  HeartPulse,
  House,
  type LucideIcon,
  PawPrint,
  Plane,
  ReceiptText,
  Shapes,
  ShoppingBag,
  ShoppingCart,
  Utensils,
} from "lucide-react";

const RULES: [RegExp, LucideIcon][] = [
  [/mercado|feira|hortifruti/, ShoppingCart],
  [/restaurante|comida|lanche|delivery|cafe|bar\b/, Utensils],
  [/transporte|uber|carro|combustivel|onibus/, Car],
  [/moradia|casa|aluguel|condominio/, House],
  [/saude|farmacia|medico/, HeartPulse],
  [/academia|esporte/, Dumbbell],
  [/lazer|cinema|diversao|jogo/, Clapperboard],
  [/educacao|curso|escola|livro/, BookOpen],
  [/compra|roupa/, ShoppingBag],
  [/servico|conta|assinatura|internet/, ReceiptText],
  [/pet|cachorro|gato/, PawPrint],
  [/viagem|ferias/, Plane],
  [/presente/, Gift],
  [/salario|freelance|renda|venda/, CircleDollarSign],
];

export function categoryIcon(name: string): LucideIcon {
  const plain = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  return RULES.find(([pattern]) => pattern.test(plain))?.[1] ?? Shapes;
}

export function toneOf(name: string): number {
  return [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 997, 7) % 3;
}
