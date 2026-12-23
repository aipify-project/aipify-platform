import { SALES_GUIDE_ARTICLES, salesGuideArticleHref } from "./catalog";
import { loadSalesGuideLocalePack } from "./load-content";
import { searchSalesGuideArticles, searchSalesGuideFaq } from "./search";

const GUIDE_QUERY =
  /(salgsguide|sales guide|säljguide|poradnik sprzedaży|посібник з продаж|guía de ventas|finne kunder|find customers|hitta kunder|finde kunder|znaleźć klientów|знайти клієнтів|encontrar clientes|innvending\w*|objection\w*|invändning\w*|indsigelse\w*|zastrzeżen\w*|заперечен\w*|objeci[oó]n\w*|salgsplan|sales plan|säljplan|plan sprzedaży|план продаж|plan de ventas|behovsspørsmål|needs question|behovsfråg|behovsspørgsmål|pytania o potrzeby|питання про потреби|preguntas de necesidad|kom i gang|getting started|første uke|first week|första veckan|første uge|pierwszy tydzień|перший тиждень|primera semana|produktpresentasjon|presentasjon|presentation|præsentation|prezentacj|презентац|presentaci[oó]n|fiktiv|fictional|øv på|practice|övning|øvelse|ćwicz|потренуй|practica|gjeldende pris|current price|produktvilkår|product terms)/i;

const UNAVAILABLE: Record<string, string> = {
  no: "Salgsguiden er ikke publisert på dette språket ennå. Jeg viser ikke en artikkel på et annet språk som om den var oversatt.",
  en: "The sales guide is not published in this language yet. I will not present another language as if it were a translation.",
  sv: "Säljguiden är inte publicerad på det här språket ännu. Jag visar inte en artikel på ett annat språk som om den vore översatt.",
  da: "Salgsguiden er ikke udgivet på dette sprog endnu. Jeg viser ikke en artikel på et andet sprog, som om den var oversat.",
  pl: "Poradnik sprzedaży nie jest jeszcze opublikowany w tym języku. Nie pokażę artykułu w innym języku tak, jakby był tłumaczeniem.",
  uk: "Посібник з продажів ще не опубліковано цією мовою. Я не показуватиму статтю іншою мовою так, ніби це переклад.",
  es: "La guía de ventas aún no está publicada en este idioma. No mostraré un artículo en otro idioma como si fuera una traducción.",
};

export function isSalesGuideQuery(message: string): boolean {
  return GUIDE_QUERY.test(message.trim());
}

export function buildSalesGuideKompisAnswer(input: {
  locale: string;
  message: string;
  workspace: "growth_partner" | "merchant_sales_partner";
}): { answer: string; sourceId: string; sourceLabel: string; href: string } | null {
  if (!isSalesGuideQuery(input.message)) return null;
  const locale = input.locale.trim().toLowerCase();
  const pack = loadSalesGuideLocalePack(locale);
  if (!pack || pack.locale !== locale) {
    return {
      answer:
        UNAVAILABLE[locale] ??
        "The sales guide is not published in this language yet. I will not present another language as if it were a translation.",
      sourceId: "sales-guide-unavailable",
      sourceLabel: "Sales Guide",
      href: "/app/sales-partner/tools",
    };
  }

  const articles = searchSalesGuideArticles(pack, SALES_GUIDE_ARTICLES, input.message, null, null).slice(0, 2);
  const faqs = searchSalesGuideFaq(pack, input.message).slice(0, 1);
  const primary = articles[0] ?? SALES_GUIDE_ARTICLES.find((item) => item.id === "SG01");
  if (!primary) return null;
  const text = pack.articles[primary.id];
  if (!text) return null;

  const merchantNotes: Record<string, string> = {
    no: "Aipify-eksemplene i guiden gjelder Aipifys eget selgerprogram. I et annet firmas selgerprogram bruker du bare det firmaets produkter og lenker. Guiden gir ikke salgsrett.",
    en: "Aipify examples in the guide belong to Aipify’s own seller program. In another company’s seller program, use only that company’s products and links. The guide does not grant sales rights.",
    sv: "Aipify-exemplen i guiden gäller Aipifys eget säljprogram. I ett annat företags säljprogram använder du bara det företagets produkter och länkar. Guiden ger ingen säljrätt.",
    da: "Aipify-eksemplerne i guiden gælder Aipifys eget sælgerprogram. I et andet firmas sælgerprogram bruger du kun det firmas produkter og links. Guiden giver ikke salgsret.",
    pl: "Przykłady Aipify w poradniku dotyczą własnego programu sprzedaży Aipify. W programie sprzedaży innej firmy używaj tylko produktów i linków tej firmy. Poradnik nie daje prawa do sprzedaży.",
    uk: "Приклади Aipify у посібнику стосуються власної програми продажів Aipify. У програмі продажів іншої компанії використовуйте лише продукти й посилання цієї компанії. Посібник не дає права продавати.",
    es: "Los ejemplos de Aipify en la guía pertenecen al programa de ventas propio de Aipify. En el programa de ventas de otra empresa usa solo los productos y enlaces de esa empresa. La guía no concede derecho de venta.",
  };
  const learningNotes: Record<string, string> = {
    no: "Dette er læring. Det gir ikke salgsrett, sertifikat eller rett til å sende. Jeg finner ikke opp priser, provisjon eller kampanjetall.",
    en: "This is learning. It does not grant sales rights, a certificate, or permission to send. I do not invent prices, commission, or campaign figures.",
    sv: "Detta är lärande. Det ger ingen säljrätt, inget certifikat och ingen rätt att skicka. Jag hittar inte på priser, provision eller kampanjsiffror.",
    da: "Dette er læring. Det giver ikke salgsret, certifikat eller ret til at sende. Jeg opfinder ikke priser, provision eller kampagnetal.",
    pl: "To jest nauka. Nie daje prawa do sprzedaży, certyfikatu ani prawa do wysyłki. Nie wymyślam cen, prowizji ani wyników kampanii.",
    uk: "Це навчання. Воно не дає права продавати, сертифіката чи права надсилати. Я не вигадую ціни, комісію чи показники кампаній.",
    es: "Esto es aprendizaje. No concede derecho de venta, certificado ni permiso para enviar. No invento precios, comisiones ni cifras de campaña.",
  };
  const practiceNotes: Record<string, string> = {
    no: "\n\nØvingen er fiktiv. Den er ikke en offisiell eksamen, og den bruker ikke ekte kundedata.",
    en: "\n\nThe practice is fictional. It is not an official exam, and it does not use real customer data.",
    sv: "\n\nÖvningen är fiktiv. Den är inte en officiell examen och använder inte riktiga kunddata.",
    da: "\n\nØvelsen er fiktiv. Den er ikke en officiel eksamen, og den bruger ikke rigtige kundedata.",
    pl: "\n\nĆwiczenie jest fikcyjne. To nie jest oficjalny egzamin i nie używa prawdziwych danych klientów.",
    uk: "\n\nВправа є вигаданою. Це не офіційний іспит, і вона не використовує справжні дані клієнтів.",
    es: "\n\nLa práctica es ficticia. No es un examen oficial y no usa datos reales de clientes.",
  };
  const scopeNote =
    input.workspace === "merchant_sales_partner"
      ? merchantNotes[pack.locale] ?? merchantNotes.en
      : learningNotes[pack.locale] ?? learningNotes.en;

  const faqLine = faqs[0] ? `\n\n${faqs[0].text.question}\n${faqs[0].text.answer}` : "";
  const practice = /\b(øv|practice|öv|øve|ćwicz|потренуй|practica|fiktiv|fictional|fikcyj|вигада|fictici)\b/i.test(
    input.message,
  )
    ? practiceNotes[pack.locale] ?? practiceNotes.en
    : "";

  return {
    answer: `${text.title}\n\n${text.intro}\n\n${text.steps.slice(0, 3).join("\n")}\n\n${text.next}${faqLine}${practice}\n\n${scopeNote}\n\n${salesGuideArticleHref(primary.id)}`,
    sourceId: `sales-guide-${primary.id}`,
    sourceLabel: text.title,
    href: salesGuideArticleHref(primary.id),
  };
}
