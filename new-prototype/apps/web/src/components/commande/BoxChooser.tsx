"use client";

import { Alert, Button, Card, Modal, RadioCards, VisuallyHidden, typo } from "@repo/ui";
import { useActionState, useEffect, useRef, useState } from "react";
import type { BoxPublique } from "@/server/commandes/catalogue";
import { BoxVisuel } from "./BoxVisuel";
import { articleLibelle, LIBELLES_LANGUE } from "./format";
import { IconMinus, IconPlus } from "./icons";
import type { EtatFormulaire } from "./types";

type Langue = "fr" | "nenge";
type Selection = Record<number, number>;

export interface BoxChooserProps {
  boxes: BoxPublique[];
  action: (previous: EtatFormulaire, formData: FormData) => Promise<EtatFormulaire>;
  initial: {
    boxId?: number;
    langueLivret?: Langue | null;
    produitsChoisis?: { produitId: number; quantite: number }[];
  };
  /** Box whose details open on load (`?box=` link, also the no-JavaScript path). */
  ouverte?: number;
}

export function BoxChooser({ boxes, action, initial, ouverte }: BoxChooserProps) {
  const [etat, formAction, pending] = useActionState(action, {});
  const [openId, setOpenId] = useState<number | null>(null);
  useEffect(() => {
    if (ouverte) setOpenId(ouverte);
  }, [ouverte]);
  const open = boxes.find((box) => box.id === openId) ?? null;

  return (
    <>
      <ul className="tmp-commande-boxes" data-testid="commande-boxes">
        {boxes.map((box, index) => (
          <Card
            key={box.id}
            as="li"
            tone="accent"
            headingLevel={2}
            title={typo(box.titre)}
            media={
              <BoxVisuel
                image={box.image}
                sizes="(min-width: 1024px) 300px, (min-width: 768px) 50vw, 100vw"
                priority={index === 0}
              />
            }
            footer={
              <Button
                variant="secondary"
                size="md"
                icon={<IconPlus />}
                aria-haspopup="dialog"
                onClick={() => setOpenId(box.id)}
                data-testid="commande-box-details"
              >
                {typo("Plus d'infos")}
                <VisuallyHidden>{typo(` : ${box.titre}`)}</VisuallyHidden>
              </Button>
            }
            className="tmp-commande-box"
            data-testid="commande-box"
          >
            {box.description ? (
              <p className="tmp-commande-box__description">{typo(box.description)}</p>
            ) : null}
          </Card>
        ))}
      </ul>
      <Modal
        open={open !== null}
        onClose={() => setOpenId(null)}
        title={open ? typo(open.titre) : ""}
        className="tmp-commande-modal"
      >
        {open ? (
          <BoxDetail
            key={open.id}
            box={open}
            initial={initial.boxId === open.id ? initial : {}}
            etat={etat}
            formAction={formAction}
            pending={pending}
          />
        ) : null}
      </Modal>
    </>
  );
}

function BoxDetail({
  box,
  initial,
  etat,
  formAction,
  pending,
}: {
  box: BoxPublique;
  initial: BoxChooserProps["initial"];
  etat: EtatFormulaire;
  formAction: (formData: FormData) => void;
  pending: boolean;
}) {
  const [langue, setLangue] = useState<Langue | null>(
    initial.langueLivret ?? (box.langues.length > 0 ? (box.langues[0] ?? null) : null),
  );
  const [selection, setSelection] = useState<Selection>(() =>
    Object.fromEntries((initial.produitsChoisis ?? []).map((l) => [l.produitId, l.quantite])),
  );
  const [erreurLocale, setErreurLocale] = useState<string | null>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const total = Object.values(selection).reduce((sum, n) => sum + n, 0);
  const n = box.nbProduitsAuChoix;
  const message = erreurLocale ?? etat.message ?? null;

  useEffect(() => {
    if (etat.essai) alertRef.current?.focus();
  }, [etat.essai]);

  function change(produitId: number, delta: number) {
    setErreurLocale(null);
    setSelection((current) => {
      const next = Math.max(0, Math.min(box.maxParProduit, (current[produitId] ?? 0) + delta));
      const { [produitId]: _removed, ...rest } = current;
      return next > 0 ? { ...rest, [produitId]: next } : rest;
    });
  }

  const lignes =
    box.type === "thematique"
      ? box.lignes.filter((ligne) => ligne.langue === null || ligne.langue === langue)
      : [];

  return (
    <form
      action={formAction}
      className="tmp-commande-detail"
      onSubmit={(event) => {
        if (box.type === "sur_mesure" && total !== n) {
          event.preventDefault();
          setErreurLocale(`Choisis exactement ${n} articles.`);
          alertRef.current?.focus();
        }
      }}
      data-testid="commande-box-detail"
    >
      <input type="hidden" name="boxId" value={box.id} />
      <div className="tmp-commande-detail__media">
        <BoxVisuel image={box.image} sizes="(min-width: 640px) 560px, 100vw" />
      </div>
      {box.description ? <p>{typo(box.description)}</p> : null}

      {box.type === "thematique" ? (
        <>
          {box.langues.length > 1 ? (
            <RadioCards
              name="langueLivret"
              legend="Langue du livret et du jeu de cartes"
              variant="pill"
              value={langue ?? undefined}
              onChange={(value) => setLangue(value as Langue)}
              options={box.langues.map((value) => ({ value, label: LIBELLES_LANGUE[value] }))}
            />
          ) : langue ? (
            <input type="hidden" name="langueLivret" value={langue} />
          ) : null}
          <h3 className="tmp-commande-detail__subtitle">
            {typo("Ce que tu trouveras dans ta box :")}
          </h3>
          <ul className="tmp-commande-articles" data-testid="commande-box-articles">
            {lignes.map((ligne) => (
              <li key={ligne.produitId}>{articleLibelle(ligne)}</li>
            ))}
          </ul>
        </>
      ) : (
        <fieldset className="tmp-commande-surmesure" data-testid="commande-surmesure">
          <legend className="tmp-commande-detail__subtitle">
            {typo(`Choisis ${n} articles (${box.maxParProduit} fois le même au maximum)`)}
          </legend>
          <p
            className="tmp-commande-surmesure__total"
            aria-live="polite"
            data-testid="commande-surmesure-total"
          >
            {total} / {n} {total > 1 ? "articles choisis" : "article choisi"}
          </p>
          <ul className="tmp-commande-surmesure__list">
            {box.produitsSurMesure.map((produit) => {
              const quantite = selection[produit.id] ?? 0;
              return (
                <li
                  key={produit.id}
                  className="tmp-commande-surmesure__item"
                  data-testid="commande-surmesure-item"
                >
                  <div className="tmp-commande-surmesure__text">
                    <span className="tmp-commande-surmesure__name">{typo(produit.nom)}</span>
                    {produit.description ? (
                      <span className="tmp-commande-surmesure__description">
                        {typo(produit.description)}
                      </span>
                    ) : null}
                  </div>
                  <div className="tmp-commande-qty">
                    <Button
                      variant="secondary"
                      size="md"
                      className="tmp-commande-qty__button"
                      icon={<IconMinus />}
                      disabled={quantite === 0}
                      onClick={() => change(produit.id, -1)}
                      data-testid="commande-surmesure-moins"
                    >
                      <VisuallyHidden>{typo(`Retirer un article : ${produit.nom}`)}</VisuallyHidden>
                    </Button>
                    <output
                      className="tmp-commande-qty__value"
                      aria-label={typo(`Quantité : ${produit.nom}`)}
                    >
                      {quantite}
                    </output>
                    <Button
                      variant="secondary"
                      size="md"
                      className="tmp-commande-qty__button"
                      icon={<IconPlus />}
                      disabled={quantite >= box.maxParProduit || total >= n}
                      onClick={() => change(produit.id, 1)}
                      data-testid="commande-surmesure-plus"
                    >
                      <VisuallyHidden>{typo(`Ajouter un article : ${produit.nom}`)}</VisuallyHidden>
                    </Button>
                  </div>
                  {quantite > 0 ? (
                    <input type="hidden" name={`produit-${produit.id}`} value={quantite} />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}

      <div ref={alertRef} tabIndex={-1} className="tmp-commande-detail__alert">
        {message ? (
          <Alert tone="danger" announce>
            {typo(message)}
          </Alert>
        ) : null}
      </div>
      <Button type="submit" block loading={pending} data-testid="commande-box-submit">
        Commander
      </Button>
    </form>
  );
}
