export const origin = "https://offclassicstudio.com";
export const email = "contact@offclassicstudio.com";

export const departments = [
  {
    name: "Wear",
    icon: "M8 3 2 6l2 5 3-1v11h10V10l3 1 2-5-6-3a4 4 0 0 1-8 0Z",
    fr: [
      "Habillez votre équipe aux couleurs de votre marque. Précisez les tailles, les quantités et l’emplacement du logo.",
      "Chandails à capuchon",
      "T-shirts",
      "Polos",
      "Uniformes",
      "Vêtements personnalisés",
    ],
    en: [
      "Outfit your team in your brand colours. Specify sizes, quantities and logo placement.",
      "Hoodies",
      "T-shirts",
      "Polos",
      "Uniforms",
      "Custom apparel",
    ],
  },
  {
    name: "Print",
    icon: "m2 8 10-5 10 5-10 5Z M2 12l10 5 10-5 M2 16l10 5 10-5",
    fr: [
      "Du comptoir à la vitrine, déclinez votre identité sur papier et grand format. Indiquez les dimensions, le tirage et la finition souhaitée.",
      "Cartes professionnelles",
      "Dépliants",
      "Menus",
      "Emballages",
      "Enseignes",
      "Sacs promotionnels",
      "Tasses personnalisées",
    ],
    en: [
      "Bring your identity to print, from the counter to the storefront. Include dimensions, print run and preferred finish.",
      "Business cards",
      "Flyers",
      "Menus",
      "Packaging",
      "Signs",
      "Promotional totes",
      "Custom mugs",
    ],
  },
  {
    name: "Digital",
    icon: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M3 12h18 M12 3q-8 9 0 18 8-9 0-18",
    fr: [
      "Présentez vos services ou vendez en ligne. Décrivez votre clientèle, vos marchés et les actions attendues sur votre site.",
      "Sites Internet",
      "Boutiques en ligne",
      "Marketing numérique",
    ],
    en: [
      "Showcase your services or sell online. Describe your audience, target markets and what visitors should do on your site.",
      "Websites",
      "E-commerce",
      "Digital marketing",
    ],
  },
  {
    name: "Media",
    icon: "M2 7h6l2-3h4l2 3h6v13H2Z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    fr: [
      "Montrez vos produits, vos lieux et votre équipe en images. Précisez le lieu, les dates et les formats de diffusion.",
      "Photographie",
      "Vidéo professionnelle",
      "Prises de vues par drone",
    ],
    en: [
      "Show your products, spaces and team in action. Share the location, dates and intended distribution formats.",
      "Photography",
      "Professional video",
      "Drone footage",
    ],
  },
  {
    name: "Tech",
    icon: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
    fr: [
      "Simplifiez les opérations de votre entreprise. Décrivez une tâche à améliorer, les outils en place et les utilisateurs concernés.",
      "Logiciels sur mesure",
      "Applications mobiles",
      "Automatisation",
      "Intelligence artificielle",
    ],
    en: [
      "Simplify your business operations. Describe a task to improve, the tools already in use and who uses them.",
      "Custom software",
      "Mobile apps",
      "Automation",
      "Artificial intelligence",
    ],
  },
  {
    name: "Loyalty",
    icon: "M2 5h20v14H2Z M2 10h20 M6 15h4",
    fr: [
      "Facilitez le retour de vos clients avec un programme de récompenses. Précisez les avantages prévus et votre système de caisse.",
      "Cartes physiques",
      "Cartes numériques",
      "Cartes NFC",
      "Codes QR",
    ],
    en: [
      "Encourage repeat visits with a rewards program. Describe the benefits you plan to offer and your point-of-sale system.",
      "Physical cards",
      "Digital cards",
      "NFC cards",
      "QR codes",
    ],
  },
].map((d) => ({ ...d, slug: d.name.toLowerCase() }));

export const routes = [
  "",
  "catalogue",
  "quote",
  ...departments.map((d) => d.slug),
];
export function url(en: boolean, slug = "") {
  return "/" + [en ? "en" : "", slug].filter(Boolean).join("/");
}

export const products = departments.flatMap((d) =>
  d.fr.slice(1).map((fr, index) => ({
    id: d.slug + index,
    fr,
    en: d.en[index + 1],
    category: d.slug,
    department: d.name,
    icon: d.icon,
    physical: ["wear", "print", "loyalty"].includes(d.slug),
  })),
);
export const colors = ["#191919", "#f4f1e7", "#323f58", "#77473d", "#ffffff"];
export const sizes = ["XS", "S", "M", "L", "XL", "XXL"];
export type Item = {
  id: string;
  qty: number;
  size: string;
  color: string;
  x: number;
  y: number;
  scale: number;
  logo: string;
};
export function itemFor(id: string): Item {
  return {
    id,
    qty: 1,
    size: id.startsWith("wear") ? "M" : "",
    color: colors[0],
    x: 50,
    y: 46,
    scale: 22,
    logo: "",
  };
}

export const publicRoutes = [
  ...routes,
  ...products.map((p) => "product/" + p.id),
];
export const pages = [...publicRoutes, "cart", "account"];
