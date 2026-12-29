/**
 * Calculs d'affichage des recettes. Fonctions pures, sans réseau ni React.
 * Lancer : node --test mobile/lib/recettes-affichage.test.mjs   (Node >= 22)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tempsCarte, quantitePourParts, initiale, indiceAplat, filtrerCatalogue, formatDuree, reperesRecette } from './recettes-affichage.ts';

test('la quantité suit le nombre de parts', () => {
  assert.equal(quantitePourParts(50, 4), 200);
  assert.equal(quantitePourParts(50, 1), 50);
  assert.equal(quantitePourParts(0, 4), 0);
});

test("un nombre de parts absurde ne produit pas de quantité absurde", () => {
  assert.equal(quantitePourParts(50, 0), 0);
  assert.equal(quantitePourParts(50, -3), 0);
});

test("l'initiale est la première lettre, en majuscule", () => {
  assert.equal(initiale('gratin dauphinois'), 'G');
  assert.equal(initiale('  Salade César'), 'S');
  assert.equal(initiale('Œufs mimosa'), 'Œ');
});

test("un nom vide donne une initiale neutre plutôt qu'une erreur", () => {
  assert.equal(initiale(''), '?');
  assert.equal(initiale('   '), '?');
});

test("la couleur d'aplat est stable pour un même nom", () => {
  // Elle n'est pas stockée : elle doit se redériver identique à chaque rendu,
  // sinon la liste scintillerait d'un affichage à l'autre.
  assert.equal(indiceAplat('Gratin dauphinois'), indiceAplat('Gratin dauphinois'));
});

test("la couleur d'aplat reste dans la palette", () => {
  for (const nom of ['A', 'Gratin', 'Salade César', '', 'Œufs']) {
    const i = indiceAplat(nom);
    assert.ok(Number.isInteger(i) && i >= 0 && i < 6, `hors palette pour ${nom} : ${i}`);
  }
});

test('le filtrage ignore la casse et les accents', () => {
  const produits = [
    { name: 'Crème Fraîche Épaisse', brand: 'CARREFOUR' },
    { name: 'Spaghetti n°5', brand: null },
  ];
  assert.equal(filtrerCatalogue(produits, 'creme').length, 1);
  assert.equal(filtrerCatalogue(produits, 'CRÈME').length, 1);
  assert.equal(filtrerCatalogue(produits, 'fraiche epaisse').length, 1);
});

test('le filtrage porte aussi sur la marque', () => {
  const produits = [{ name: 'Lait demi-écrémé', brand: 'CARREFOUR' }];
  assert.equal(filtrerCatalogue(produits, 'carrefour').length, 1);
});

test('une requête vide ou trop courte ne filtre rien', () => {
  const produits = [{ name: 'A', brand: null }, { name: 'B', brand: null }];
  assert.equal(filtrerCatalogue(produits, '').length, 2);
  assert.equal(filtrerCatalogue(produits, '  ').length, 2);
});

test('une requête sans correspondance rend une liste vide, pas tout le catalogue', () => {
  const produits = [{ name: 'Lait', brand: null }];
  assert.equal(filtrerCatalogue(produits, 'perlimpinpin').length, 0);
});

// --- Durées lisibles ---

test('les minutes se lisent telles quelles sous une heure', () => {
  assert.equal(formatDuree(9), '9 min');
  assert.equal(formatDuree(45), '45 min');
  assert.equal(formatDuree(59), '59 min');
});

test("au-delà d'une heure, on passe aux heures", () => {
  assert.equal(formatDuree(60), '1 h');
  assert.equal(formatDuree(67), '1 h 07');
  assert.equal(formatDuree(90), '1 h 30');
  assert.equal(formatDuree(300), '5 h');
});

test("une durée absente ou nulle ne s'affiche pas", () => {
  // Zéro minute de cuisson est une donnée vraie, mais « 0 min » à l'écran
  // n'apprend rien : c'est à l'appelant de ne rien montrer.
  assert.equal(formatDuree(null), null);
  assert.equal(formatDuree(undefined), null);
  assert.equal(formatDuree(0), null);
  assert.equal(formatDuree(-5), null);
});

import {collectionsRepas} from './recettes-affichage.ts';
test('classement par durée, recherche par ingrédient et tri alphabétique',()=>{
 const rows=['Toast','Pâtes','Curry','Bol'].map((name,i)=>({name,ingredients:[{name:'Crème'}],prep_minutes:[15,30,40,null][i]}));
 assert.equal(collectionsRepas(rows,'',false,false).length,4);
 assert.deepEqual(collectionsRepas(rows,'creme',true,true)[0].items.map(r=>r.name),['Pâtes','Toast']);
 assert.deepEqual(collectionsRepas(rows,'pates creme',false,true)[0].items.map(r=>r.name),['Pâtes']);
});

test('repères en tête de fiche, par personne et sans inventer une cuisson inconnue',()=>{
  const textes=(...args)=>reperesRecette(...args).map(r=>r.texte);
  assert.deepEqual(textes(9,0,754),['Prépa 9 min','Sans cuisson','754 kcal / pers.']);
  assert.deepEqual(textes(15,65,null),['Prépa 15 min','Cuisson 1 h 05']);
  assert.deepEqual(textes(null,null,null),[]);
});

test('La carte distingue la cuisson du temps total sans compter deux fois',()=>{
  const label=(prep_minutes,cook_minutes)=>tempsCarte({prep_minutes,cook_minutes});
  assert.equal(label(10,20),'30 min dont 20 min de cuisson');
  assert.equal(label(15,50),'1 h 05 dont 50 min de cuisson');
  assert.equal(label(9,0),'9 min · Sans cuisson');
  assert.equal(label(null,0),'Sans cuisson');
  assert.equal(label(null,12),'Cuisson 12 min');
  assert.equal(label(8,null),'Prépa 8 min · Cuisson non précisée');
  assert.equal(label(null,null),'Durée non précisée');
});
