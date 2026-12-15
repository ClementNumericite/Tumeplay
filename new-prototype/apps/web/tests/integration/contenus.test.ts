import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";
import { plainTextToRichText } from "@/seed/lexical";
import {
  loadLieuxUtiles,
  loadPage,
  loadStatistiques,
  loadThemePage,
  loadThemes,
  startOfLocalWeek,
  visibleContenus,
} from "@/server/contenus";
import { query, sql } from "@/server/db";
import { getPayload } from "@/server/payload";
import { ensureSession, VIA_COOKIE } from "@/server/session";
import { createCommune, createReferent, createTheme, MemoryCookieJar, uid } from "./factories";

async function createContenu(
  theme: number,
  data: {
    titre?: string;
    ordre?: number;
    publie?: boolean;
    tranchesAge?: ("11-14" | "15-17" | "18-24" | "25-plus")[];
    texte?: string;
    lienExterne?: string;
  },
) {
  const payload = await getPayload();
  return payload.create({
    collection: "contenus",
    data: {
      titre: data.titre ?? `Contenu ${uid()}`,
      texte: plainTextToRichText(data.texte ?? "Un texte."),
      theme,
      ordre: data.ordre,
      publie: data.publie ?? true,
      tranchesAge: data.tranchesAge,
      lienExterne: data.lienExterne,
    },
    depth: 0,
  });
}

describe("themes", () => {
  it("lists only published themes, in display order, and tells which ones offer a quiz", async () => {
    const payload = await getPayload();
    const { theme: avecQuiz } = await createTheme({ questions: 1 });
    const { theme: sansQuestion } = await createTheme({ questions: 0 });
    const { theme: quizInactif } = await createTheme({ questions: 1 });
    const { theme: brouillon } = await createTheme({ questions: 0 });
    await payload.update({ collection: "themes", id: avecQuiz.id, data: { ordre: -30 } });
    await payload.update({ collection: "themes", id: sansQuestion.id, data: { ordre: -20 } });
    await payload.update({
      collection: "themes",
      id: quizInactif.id,
      data: { ordre: -10, quizActif: false },
    });
    await payload.update({ collection: "themes", id: brouillon.id, data: { publie: false } });

    const themes = await loadThemes();
    const ids = themes.map((theme) => theme.id);
    expect(ids).not.toContain(brouillon.id);
    expect(ids.indexOf(avecQuiz.id)).toBeLessThan(ids.indexOf(sansQuestion.id));
    expect(ids.indexOf(sansQuestion.id)).toBeLessThan(ids.indexOf(quizInactif.id));
    const byId = new Map(themes.map((theme) => [theme.id, theme]));
    expect(byId.get(avecQuiz.id)?.quizDisponible).toBe(true);
    expect(byId.get(sansQuestion.id)?.quizDisponible).toBe(false);
    expect(byId.get(quizInactif.id)?.quizDisponible).toBe(false);
  });

  it("does not count inactive questions as a quiz", async () => {
    const payload = await getPayload();
    const { theme, questions } = await createTheme({ questions: 1 });
    await payload.update({ collection: "questions", id: questions[0]!.id, data: { actif: false } });
    const page = await loadThemePage(theme.slug);
    expect(page?.theme.quizDisponible).toBe(false);
  });

  it("returns null for an unknown or unpublished theme", async () => {
    const payload = await getPayload();
    const { theme } = await createTheme({ questions: 0 });
    await payload.update({ collection: "themes", id: theme.id, data: { publie: false } });
    expect(await loadThemePage(theme.slug)).toBeNull();
    expect(await loadThemePage(`inconnu-${uid()}`)).toBeNull();
  });

  it("lists the published contents of the theme only, in display order", async () => {
    const { theme } = await createTheme({ questions: 0 });
    const { theme: autre } = await createTheme({ questions: 0 });
    const second = await createContenu(theme.id, { ordre: 2 });
    const first = await createContenu(theme.id, { ordre: 1 });
    await createContenu(theme.id, { ordre: 0, publie: false });
    await createContenu(autre.id, { ordre: 0 });

    const page = await loadThemePage(theme.slug);
    expect(page?.contenus.map((contenu) => contenu.id)).toEqual([first.id, second.id]);
  });

  it("never exposes a link that is not http or https", async () => {
    const { theme } = await createTheme({ questions: 0 });
    const sur = await createContenu(theme.id, { lienExterne: "https://www.example.org/info" });
    const piege = await createContenu(theme.id, {});
    await query(
      sql`update contenus set lien_externe = 'javascript:alert(1)' where id = ${piege.id}`,
    );

    const page = await loadThemePage(theme.slug);
    const liens = new Map(page?.contenus.map((contenu) => [contenu.id, contenu.lienExterne]));
    expect(liens.get(sur.id)).toBe("https://www.example.org/info");
    expect(liens.get(piege.id)).toBeNull();
  });

  it("shows age-restricted contents only to the matching age band", async () => {
    const { theme } = await createTheme({ questions: 0 });
    const tous = await createContenu(theme.id, { ordre: 1 });
    const grands = await createContenu(theme.id, { ordre: 2, tranchesAge: ["18-24"] });
    const page = await loadThemePage(theme.slug);
    const contenus = page?.contenus ?? [];

    expect(visibleContenus(contenus, null).map((contenu) => contenu.id)).toEqual([tous.id]);
    expect(visibleContenus(contenus, "15-17").map((contenu) => contenu.id)).toEqual([tous.id]);
    expect(visibleContenus(contenus, "18-24").map((contenu) => contenu.id)).toEqual([
      tous.id,
      grands.id,
    ]);
  });

  it("stores imported text with real lists that the Lexical editor accepts", async () => {
    const { theme } = await createTheme({ questions: 0 });
    const contenu = await createContenu(theme.id, {
      texte: "Deux méthodes :\n• la première ;\n• la seconde.\nÀ retenir.",
    });
    const page = await loadThemePage(theme.slug);
    const texte = page?.contenus.find((item) => item.id === contenu.id)?.texte;
    expect(texte?.root.children.map((node) => node.type)).toEqual([
      "paragraph",
      "list",
      "paragraph",
    ]);
  });
});

describe("pages", () => {
  it("finds an editorial page by slug, or null", async () => {
    const payload = await getPayload();
    const slug = `page-${uid()}`;
    await payload.create({
      collection: "pages",
      data: { slug, titre: "Charte de test", contenu: plainTextToRichText("Bonjour.") },
    });
    expect(await loadPage(slug)).toMatchObject({ slug, titre: "Charte de test" });
    expect(await loadPage(`absente-${uid()}`)).toBeNull();
  });
});

describe("lieux utiles", () => {
  it("groups active référents and places by commune, with public fields only", async () => {
    const payload = await getPayload();
    const { referent, commune } = await createReferent({ telephoneAlerte: "0639981234" });
    const { referent: inactif } = await createReferent();
    await payload.update({ collection: "referents", id: inactif.id, data: { actif: false } });
    const lieu = await payload.create({
      collection: "lieux-utiles",
      data: { nom: `Lieu ${uid()}`, commune: commune.id, telephone: "119", actif: true },
    });
    const ferme = await payload.create({
      collection: "lieux-utiles",
      data: { nom: `Lieu fermé ${uid()}`, commune: commune.id, actif: false },
    });
    const partout = await payload.create({
      collection: "lieux-utiles",
      data: { nom: `Ligne d'écoute ${uid()}`, actif: true, url: "https://www.example.org" },
    });
    const vide = await createCommune();

    const groupes = await loadLieuxUtiles();
    const groupe = groupes.find((entry) => entry.commune?.id === commune.id);
    expect(groupe?.referents.map((item) => item.id)).toEqual([referent.id]);
    expect(groupe?.lieux.map((item) => item.id)).toEqual([lieu.id]);
    expect(groupes.some((entry) => entry.commune?.id === vide.id)).toBe(false);
    expect(groupes.flatMap((entry) => entry.lieux).map((item) => item.id)).not.toContain(ferme.id);
    expect(groupes.flatMap((entry) => entry.referents).map((item) => item.id)).not.toContain(
      inactif.id,
    );

    const last = groupes.at(-1);
    expect(last?.commune).toBeNull();
    expect(last?.lieux.map((item) => item.id)).toContain(partout.id);

    expect(Object.keys(groupe?.referents[0] ?? {}).sort()).toEqual(
      [
        "adresse",
        "horaires",
        "id",
        "nomContact",
        "reserveAuxEleves",
        "structure",
        "typeStructure",
      ].sort(),
    );
    const serialised = JSON.stringify(groupes);
    expect(serialised).not.toContain(referent.email);
    expect(serialised).not.toContain("0639981234");
  });
});

describe("statistiques", () => {
  it("starts the week on Monday 00:00 in Cayenne", () => {
    expect(startOfLocalWeek(new Date("2031-01-08T15:00:00Z")).toISOString()).toBe(
      "2031-01-06T03:00:00.000Z",
    );
    expect(startOfLocalWeek(new Date("2031-01-06T02:59:00Z")).toISOString()).toBe(
      "2030-12-30T03:00:00.000Z",
    );
  });

  it("counts created sessions and handed-over boxes, this week and in total", async () => {
    const now = new Date("2031-01-08T15:00:00Z");
    const before = await loadStatistiques(now);
    const insert = (type: string, at: string) =>
      query(
        sql`insert into evenements (type, created_at, updated_at) values (${type}, ${at}, ${at})`,
      );
    await insert("session_creee", "2031-01-06T03:00:00Z");
    await insert("session_creee", "2031-01-06T02:59:00Z");
    await insert("commande_remise", "2031-01-07T12:00:00Z");
    await insert("commande_confirmee", "2031-01-07T12:00:00Z");
    await insert("session_creee", "2031-01-09T12:00:00Z");

    const after = await loadStatistiques(now);
    expect(after.utilisateurs.semaine - before.utilisateurs.semaine).toBe(1);
    expect(after.utilisateurs.total - before.utilisateurs.total).toBe(2);
    expect(after.boxRemises.semaine - before.boxRemises.semaine).toBe(1);
    expect(after.boxRemises.total - before.boxRemises.total).toBe(1);
    await query(sql`delete from evenements where created_at >= '2031-01-01'`);
  });
});

describe("proxy", () => {
  function setCookies(response: Response): Map<string, string> {
    return new Map(
      response.headers.getSetCookie().map((line) => {
        const [pair = ""] = line.split(";");
        const index = pair.indexOf("=");
        return [pair.slice(0, index), pair.slice(index + 1)];
      }),
    );
  }

  it("stores a relay code from ?via= and removes it from the address", async () => {
    const response = proxy(
      new NextRequest("http://localhost/themes/decouvre-ton-corps?via=pairtest&x=1", {
        headers: { cookie: "tmp_onboarding=1" },
      }),
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("http://localhost/themes/decouvre-ton-corps?x=1");
    expect(setCookies(response).get(VIA_COOKIE)).toBe("PAIRTEST");
  });

  it("ignores a malformed relay code but still cleans the address", () => {
    const response = proxy(
      new NextRequest("http://localhost/contact?via=%3Cscript%3E", {
        headers: { cookie: "tmp_onboarding=1" },
      }),
    );
    expect(response.headers.get("location")).toBe("http://localhost/contact");
    expect(setCookies(response).has(VIA_COOKIE)).toBe(false);
  });

  it("sends the first visit of the home page to the onboarding, which then marks it as seen", () => {
    const first = proxy(new NextRequest("http://localhost/"));
    expect(first.headers.get("location")).toBe("http://localhost/bienvenue");
    expect(setCookies(first).has("tmp_onboarding")).toBe(false);

    const slides = proxy(new NextRequest("http://localhost/bienvenue"));
    expect(slides.headers.get("location")).toBeNull();
    expect(setCookies(slides).get("tmp_onboarding")).toBe("1");

    const home = proxy(
      new NextRequest("http://localhost/", { headers: { cookie: "tmp_onboarding=1" } }),
    );
    expect(home.headers.get("location")).toBeNull();
    expect(home.headers.get("x-middleware-next")).toBe("1");
  });

  it("leaves non-GET requests alone", () => {
    const response = proxy(new NextRequest("http://localhost/?via=PAIRTEST", { method: "POST" }));
    expect(response.headers.get("location")).toBeNull();
  });

  it("hands the captured code to the session, which records the relay", async () => {
    const payload = await getPayload();
    const code = `R${uid()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 10)}`;
    const relais = await payload.create({
      collection: "relais",
      data: { nom: "Pair de test", type: "pair", code, actif: true },
    });
    const response = proxy(new NextRequest(`http://localhost/?via=${code.toLowerCase()}`));
    const jar = new MemoryCookieJar();
    jar.set(VIA_COOKIE, setCookies(response).get(VIA_COOKIE) ?? "");

    const session = await ensureSession(jar);
    expect(session.origine).toBe("pair");
    expect(session.relais).toBe(relais.id);
    expect(jar.get(VIA_COOKIE)).toBeUndefined();
  });
});
