// Fonction serveur « guide » : guides d'utilisation réservés à l'équipe du cabinet (membres connectés seulement).
// Le contenu reste sur le serveur : il n'est jamais publié sur le site ni dans les fichiers publics de l'application.
import { createClient } from "npm:@supabase/supabase-js@2";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const S = (id: string, titre: string, corps: string) => `<section id="${id}"><h2>${titre}</h2>${corps}</section>`;
const ETAPES = (L: string[]) => `<ol class="et">${L.map((x) => `<li>${x}</li>`).join("")}</ol>`;
const TRUC = (t: string) => `<div class="truc">${t}</div>`;

const COMPTA = [
  S("demarrer", "1. Démarrer un dossier", ETAPES([
    "<b>Créer le dossier</b> : liste des dossiers › nom du client › <em>Créer le dossier</em>. Choisissez le type d’entreprise : le plan comptable de base se construit avec les comptes du secteur et les codes IGRF déjà associés (ou versez le plan exporté de Sage). Un dossier peut être relié à la fiche du client dans la Gestion même si les noms diffèrent.",
    "<b>Décrire l’entreprise</b> : Réglages › Paramètres › description (activités, employés, véhicules…), inscrit ou non à la TPS/TVQ, employeur ou non. L’IA s’en sert pour classer et pour signaler les anomalies.",
    "<b>Exercice</b> : Réglages › Paramètres › début et fin d’exercice.",
    "<b>Soldes d’ouverture</b> : Écritures › Soldes d’ouverture (versez la balance de vérification de fin d’année précédente, ou « soldes à zéro » pour un nouveau client). Les comptes de l’ancien logiciel (Sage 50) absents du plan sont ajoutés avec leurs numéros et leurs noms. L’option « fin de cet exercice » sert à produire les états d’une année déjà faite ailleurs.",
    "L’<b>Accueil</b> du dossier liste ce qui reste à mettre en place et les contrôles automatiques (✕ pour masquer un point qui ne s’applique pas).",
  ])),
  S("boite", "Nouveau dossier : la Boîte de dépôt", ETAPES([
    "Accueil › <b>Boîte de dépôt</b> : déposez tout le paquet du client d’un coup (un ZIP ou les fichiers en vrac).",
    "Chaque document est reconnu : relevés de banque et de cartes (rattachés au compte par les derniers chiffres, devise détectée, aussi en image), rapport PayPal, exports CSV, balance de l’an dernier, factures de vente et d’achat, commandes de la boutique, rapports Elavon/AMEX.",
    "<b>Cartes et comptes personnels</b> (dossier nommé PERSO, ou carte au nom du propriétaire) : envoyés à Écritures › Dépenses payées personnellement. L’IA garde ce qui est pour l’entreprise selon les consignes du dossier; ce dont elle n’est pas sûre est surligné.",
    "Le tableau propose une action par ligne : Verser, Soldes d’ouverture, Facture, Dépenses perso ou Garder pour référence. Les lignes en jaune demandent votre attention. Les comptes manquants sont proposés.",
    "Après l’analyse, l’<b>assistant ✦ pose ses questions</b> (par écrit ou à la voix) sur les documents à décider et les dépenses incertaines. Répondez comme à un collègue (« les voyages, c’est des frais de déplacement »); il applique et retient la consigne pour le dossier.",
    "« Appliquer » : exercice, comptes, soldes d’ouverture, relevés versés, factures inscrites, puis virements entre les comptes appariés. Vérifiez ensuite la Conciliation.",
  ])),
  S("methode", "Méthode de comptabilisation et comptes en dollars US", ETAPES([
    "Réglages › Paramètres › <b>Méthode de comptabilisation</b> : caisse, factures appariées aux paiements, ou ventes dans « Transactions à déposer ». La méthode et les notes « Comment on tient ce dossier » s’affichent à l’Accueil et guident l’IA.",
    "<b>Comptes en US$</b> : devise dans Paramètres (aussi détectée sur les relevés). Les relevés se concilient en US$; le grand livre convertit au taux quotidien de la Banque du Canada. En fin d’exercice, la réévaluation au taux de clôture est proposée dans les régularisations.",
    "<b>Virements entre vos comptes</b> (paiement de la Visa, change, PayPal → banque) : les deux côtés sont appariés et comptés une seule fois.",
    "<b>Frais des processeurs</b> : AMEX verse le net → « Frais du mois »; Elavon prélève ses frais en fin de mois → règle; PayPal : frais inscrits à part.",
    "<b>Détaxé ≠ exonéré</b> : ventes détaxées = taxe à 0 %, CTI/RTI récupérables; exonérées = pas de CTI.",
  ])),
  S("releves", "2. Verser les relevés", ETAPES([
    "Transactions › choisissez le <b>compte</b>, puis déposez un ou plusieurs relevés (PDF, image, CSV ou Excel).",
    "Le logiciel vérifie que <b>solde d’ouverture + transactions = solde de clôture</b>. Une ligne lue en double ou un signe inversé est corrigé à l’importation quand le relevé balance ainsi (c’est indiqué).",
    "<b>Doublons</b> : reverser un relevé, ou le même en CSV, n’ajoute rien.",
    "<b>Relevés qui chevauchent la fin d’exercice</b> : la partie hors exercice est mise de côté et entre toute seule dans l’exercice suivant.",
    "<b>Comptes liés</b> (Réglages › Comptes liés) : relevés du compte personnel ou de la holding pour apparier les virements.",
    "Dates protégées (exercice fermé ou date de verrouillage) : les transactions sont refusées et le rapport l’indique.",
  ])),
  S("classer", "3. Classer", ETAPES([
    "Onglet <b>À classer</b> : choisissez le compte; c’est enregistré tout de suite. « + Créer un nouveau compte » est en tête de chaque liste. Retenez une <b>règle</b> seulement pour ce qui se répète toujours pareil (une règle de dépense ne classe jamais une entrée d’argent).",
    "<b>Suggérées par l’IA</b> : vérifiez, puis « Accepter les suggestions ». Un virement Interac reçu n’est jamais mis en frais bancaires : s’il n’est pas clair, il reste à classer.",
    "<b>Classement en lot</b>, <b>compte transitoire</b> (« à régulariser » à l’Accueil), <b>points à vérifier</b> (✓ Vérifié ou 🔕), <b>mois révisé</b>.",
    "<b>Réponses du client</b> : « Demander les détails au client » envoie la liste des transactions du transitoire; ses explications reviennent dans le dossier.",
  ])),
  S("pieces", "4. Factures et pièces jointes", ETAPES([
    "<b>Factures</b> : déposez les factures en PDF (ou en image) : l’IA lit fournisseur, numéro, date, taxes et total. Le paiement à la banque est apparié automatiquement.",
    "<b>Payer / Encaisser</b> : choisissez le compte utilisé (compte de l’actionnaire, carte, caisse ou banque déjà versée); l’écriture se fait seule, sans double dépense. « Non payée » détache le paiement.",
    "<b>Supprimer une facture</b> (✕ dans la liste, ou depuis le grand livre) : elle disparaît avec son écriture de paiement.",
    "<b>Pièces jointes</b> : « Joindre » dans la fiche d’une transaction ou dans une écriture; un 📎 apparaît.",
  ])),
  S("ecritures", "5. Écritures et régularisations de fin d’exercice", ETAPES([
    "Écritures › <b>Nouvelle écriture</b> (type AJE au besoin). Elle doit balancer. La liste se cherche par texte, compte ou montant.",
    "<b>Supprimer plutôt que contrepasser</b> : une écriture erronée ou en double (la vôtre, celle de l’assistant ou du système) se supprime au complet, avec toutes ses lignes : bouton Supprimer dans Écritures, ou « Supprimer l’écriture » dans la fiche du grand livre. C’est noté à la piste de vérification. Impossible dans un exercice fermé : rouvrez-le d’abord.",
    "<b>Dépenses payées personnellement</b> : photos ou PDF de relevés personnels; l’IA lit les lignes surlignées, ou trie tout le relevé selon les consignes (mode « tout »). Vérifiez, puis les écritures Dt dépense / Ct dû à l’actionnaire.",
    "<b>Proposer les régularisations</b> : l’IA passe le dossier en revue (prêts, amortissement, payés d’avance, frais courus, taxes, salaires, impôts, transitoire, change). Accepter, Modifier ou Rejeter. La liste « À obtenir du client » indique les pièces manquantes.",
  ])),
  S("paie", "6. Paie et simulation de paie", ETAPES([
    "Onglet <b>Paie</b> : journal de paie (brut, retenues, cotisations de l’employeur) et écritures de paie.",
    "<b>Simulation</b> : paie type, net, coût pour l’employeur et DAS à remettre mois par mois à Revenu Québec et à l’ARC, sans rien inscrire au dossier. Chaque personne a sa fréquence, son mois de début, et peut être en « net voulu par paie ». Copie Excel et impression.",
    "La simulation est gardée <b>par dossier</b> : changer de client repart de la sienne (ou d’une simulation vide).",
  ])),
  S("concil", "7. Conciliation bancaire", ETAPES([
    "Conciliation › choisissez le compte : chaque relevé versé apparaît avec ses soldes.",
    "« Ne balance pas » : « Trouver l’écart » pointe la transaction manquante ou en trop. ⇄ inverse une entrée lue comme sortie; 🗑 retire une ligne lue en double (avec suggestion).",
    "Le solde aux livres à la fin du dernier relevé est comparé au relevé.",
  ])),
  S("rapports", "8. Rapports", ETAPES([
    "Bilan, état des résultats (comparatifs de 1 à 3 ans), résultats par mois, balance de vérification, grand livre, journal, TPS/TVQ, DAS, clients et fournisseurs, IGRF.",
    "Dans le grand livre, <b>cliquez sur une ligne</b> : une fiche s’ouvre à droite. Transaction de relevé : changer le compte ou les taxes, note, pièce jointe, ou « Retirer la transaction » (seulement pour une ligne en double ou lue en trop : sinon le relevé ne concilie plus). Écriture : changer les comptes, ouvrir l’écriture, ou « Supprimer l’écriture ». Facture : ouvrir ou supprimer.",
    "<b>Envoyer au client</b> : le rapport part en PDF, avec un courriel prérempli.",
    "<b>IGRF</b> : « Exporter pour la T2 (CSV) », puis dans TaxCycle : Data › Import GIFI; ou « Importer les IGRF de la T2 de l’an dernier ».",
  ])),
  S("exercices", "9. Exercices et mission de compilation", ETAPES([
    "Réglages › Paramètres › Exercices : <b>Fermer l’exercice</b> quand la T2 est produite. Un exercice fermé se rouvre ou se déverrouille avec une confirmation; tout est noté dans l’historique.",
    "<b>Date de verrouillage</b> : aucune modification avant une date donnée.",
    "<b>Mission de compilation</b> (NCSC 4200) : réservée au CPA.",
  ])),
  S("assistant", "10. L’assistant ✦", `<p>Bouton ✦ en bas à droite. Il voit l’écran où vous êtes. Écrivez ou dictez (🎤 : un clic pour parler, un clic pour arrêter). Exemples : « Passe une écriture de 10 000 $ dans l’encaisse en contrepartie des fournisseurs au 31 décembre », « Mets tous les dépôts directs du transitoire dans les ventes », « Enlève les taxes sur toutes les XACTE », « Supprime l’écriture VTE-01 et son annulation ». Pour défaire une erreur, il supprime l’écriture au lieu d’en passer une autre. Il montre toujours le changement avant de l’appliquer (Confirmer / Annuler).</p>`),
  S("archive", "11. Archive, piste de vérification et sécurité", ETAPES([
    "<b>Archive et export</b> : un ZIP du dossier avec les rapports en PDF, le grand livre en CSV, la piste de vérification et les pièces jointes.",
    "<b>Piste de vérification</b> (Réglages › Paramètres) : qui a changé ou supprimé quoi, quand, avant → après.",
    "<b>Sécurité</b> : double authentification par courriel et déconnexion automatique après 30 minutes sans activité.",
    "La <b>sauvegarde officielle</b> de tout le cabinet se fait dans Gestion du cabinet › ⚙ (rappel mensuel).",
  ])),
  S("routine", "12. Routine mensuelle conseillée", ETAPES([
    "Verser les relevés du mois (banque, cartes, comptes liés), ou déposer le paquet dans la Boîte de dépôt.",
    "Classer « À classer », vérifier les suggestions de l’IA, retenir les règles utiles.",
    "Traiter les points à vérifier; demander les détails au client au besoin.",
    "Concilier, puis marquer le mois révisé.",
    "Préparer la TPS/TVQ et les DAS à partir des rapports.",
  ])),
].join("");

const GESTION = [
  S("config", "1. Configuration du cabinet (⚙)", ETAPES([
    "L’état du cabinet est en haut, puis trois blocs : <b>cabinet</b> (taxes, courriel, Interac, numéro d’entreprise, facturation et taux horaires par niveau), <b>équipe et sécurité</b> (membres, rôles, invitations, journal d’activité, sauvegarde) et <b>automatisations</b> (relances, modèles de courriel, rendez-vous, courriels → tâches, essais).",
    "Une bannière s’affiche tant que l’obligatoire n’est pas fait.",
    "<b>Essais</b> : envoyez tous les courriels clients à une adresse de test, marqués [TEST], avant de les utiliser.",
  ])),
  S("clients", "2. Clients", ETAPES([
    "<b>+ Nouveau client</b> : les champs obligatoires sont vérifiés (« Fiche incomplète » indique ce qui manque). Pour une société inscrite aux taxes, la <b>fin d’exercice TPS/TVQ</b> est distincte de celle de l’impôt et obligatoire si la TPS n’est pas mensuelle.",
    "<b>Recherche</b> : tapez n’importe quelle partie du nom, du courriel, du contact, du NEQ ou du NE; rien n’est choisi tant que vous ne cliquez pas.",
    "<b>Importer</b> : export TaxCycle ou Excel (une fiche par personne, couples regroupés, jamais de NAS); <b>échéancier du Registraire</b> (Excel REQ : mots de passe clicSÉQUR envoyés directement au coffre chiffré, jamais affichés : supprimez ensuite l’Excel); <b>tableau des T2/CO-17</b> (complète seulement les champs vides des fiches existantes, ne crée jamais de compagnie; listes « pas dans le système » et « sans T2 » à télécharger). Les adresses sont découpées dans leurs cases.",
    "Fiche : nom d’usage, groupe, famille et sociétés liées, personnes à charge (sans NAS), coffre clicSÉQUR, mise à jour annuelle du Registraire, « nettoyer les doublons ».",
    "<b>👁 Voir son portail</b> : le portail exactement comme le client le voit, en lecture seule.",
  ])),
  S("nouveau", "3. La trousse d’accueil", ETAPES([
    "Onglet <b>Trousse d’accueil</b> de la fiche : accès au portail, questionnaire d’ouverture (sauf si la fiche est déjà complète), contrat, autorisations ARC et Revenu Québec, identité et conflits. Pour un client actuel : bienvenue et nouveau portail, sans questionnaire.",
    "<b>ARC</b> : le client nous ajoute lui-même avec notre numéro d’entreprise. Le courriel s’adapte : compte d’entreprise existant, entreprise à ajouter à son compte, ou pas de compte (il nous contacte).",
    "<b>Revenu Québec</b> : la procuration MR-69 part comme un courriel séparé, seulement si elle est nécessaire. Les rappels MR-69 et ARC continuent tant que ce n’est pas fait.",
    "<b>Contrat</b> : aperçu du courriel avant l’envoi; le cabinet est représenté par Mohammed Boujrad, CPA. Le contrat signé revient dans la fiche avec les signatures et l’annexe B.",
  ])),
  S("envoyer", "4. Envoyer au client et publier", ETAPES([
    "<b>Envoyer au client ▾</b> : trousse, courriel à partir d’un modèle, demande de documents ou questionnaire, document à publier ou à faire signer.",
    "<b>Publier une déclaration ou un paiement</b> : l’IA lit le montant, le code de paiement et la date limite dans le PDF joint; les instructions de paiement (ARC par banque, Revenu Québec, DAS) se remplissent seules. « Modifier » une publication envoie un avis « Mise à jour ».",
    "Le client reçoit un accusé de réception automatique à chaque dépôt.",
  ])),
  S("demandes", "5. Documents, Questionnaires et Impôts perso", ETAPES([
    "<b>Documents</b> : reçus à traiter en premier (compteur sur l’onglet), puis Traité. Les demandes de documents TPS/TVQ partent seulement deux fois : le 1er jour après la fin de la période, puis un rappel le 10 (« veuillez ignorer si déjà remis »). Vous êtes avisé dès qu’un client dépose ses documents au portail. Les clients papier : traitez-les à la réception.",
    "<b>Questionnaires</b> : envoyés et reçus; créez la fiche à partir des réponses au besoin.",
    "<b>Impôts perso</b> : À traiter (premier arrivé, premier servi), En traitement, Terminés, Fermés. « Tout télécharger » passe le dossier en traitement; « terminée » prépare une facture à approuver.",
  ])),
  S("echeances", "6. Tableau de bord, Échéancier et Tâches", ETAPES([
    "<b>Tableau de bord</b> : à traiter, échéances de la semaine et en retard, tâches, facturé et encaissé, mises à jour du Registraire dues dans 30 jours.",
    "<b>Échéancier</b> : groupé par sorte d’obligation (TPS/TVQ, DAS, T2/CO-17, acomptes…), compteurs cliquables, retards regroupés par client. Une alerte signale les fins d’exercice TPS/TVQ à inscrire.",
    "<b>Tâches</b> : Mes tâches ou par responsable; aussi créées par l’assistant et par l’analyse des courriels Outlook (brouillons de réponse seulement, rien n’est envoyé).",
  ])),
  S("facturation", "7. Facturation, Taxes à payer et Commandes", ETAPES([
    "<b>Factures</b> : nouvelle facture (ou par l’assistant), « Vérifier et envoyer » avant chaque envoi. Les numéros de TPS/TVQ du cabinet sont toujours affichés. Le client paie par <b>Interac (dépôt automatique : aucun mot de passe, numéro de facture dans le message)</b> ou par carte si offerte.",
    "<b>À approuver</b>, <b>Comptes clients</b>, <b>état de compte</b>, relances automatiques des impayés, <b>prélèvements du mois</b> (DPA Desjardins).",
    "<b>Taxes à payer</b> : paiements de taxes et d’impôts publiés aux clients, rappels avant et après la date limite, « Je ne pourrai pas payer à temps ».",
    "<b>Commandes</b> : services commandés en ligne à partir du catalogue (prix, délai, documents); documents livrés dans le portail.",
  ])),
  S("rdv", "8. Rendez-vous", `<p>Onglet <b>Rendez-vous</b> : calendrier du mois avec l’agenda Outlook des conseillers. Ouvrez ou fermez une journée ou une heure directement. Les clients réservent sur la page publique; l’événement s’ajoute à l’agenda (lien Teams en visio). Disponibilités dans ⚙.</p>`),
  S("assistant", "9. L’assistant ✦ (votre secrétaire)", `<p>Écrivez ou dictez (🎤). Exemples : « Envoie un courriel à Gestion Tremblay pour ses relevés de septembre », « Crée une tâche de suivi pour demain », « Marque la TPS de Resto XYZ comme faite », « Facture tel client, déclaration d’impôt 2025 » (prix du catalogue). Il montre toujours le changement ou le courriel avant de l’envoyer.</p>`),
  S("sauvegarde", "10. Sauvegarde", `<p>Dans <b>⚙ › équipe et sécurité</b> : un seul fichier ZIP protégé par mot de passe, avec tout le cabinet (clients, contrats, factures, impôts, comptabilité de chaque dossier en Excel, piste de vérification, pièces jointes). Chaque mois (un rappel s’affiche), sur une clé USB ou un disque externe. Gardez le mot de passe en lieu sûr.</p>`),
  S("droits", "11. Rôles de l’équipe", `<p><b>Administrateur</b> : tout, y compris facturation, paiements, sauvegarde et configuration. <b>Employé</b> : tout le travail des dossiers; ses factures sont « à approuver ». Le journal d’activité (⚙) garde qui a fait quoi et quand. Connexion avec double authentification par courriel; déconnexion après 30 minutes sans activité.</p>`),
].join("");

const GUIDES: Record<string, { titre: string; html: string }> = {
  compta: { titre: "Guide de la Comptabilité", html: COMPTA },
  gestion: { titre: "Guide de la Gestion du cabinet", html: GESTION },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ error: "non connecté" }, 401);
    const { data: membre } = await sb.from("tl_membres").select("user_id").eq("user_id", user.id).maybeSingle();
    if (!membre) return json({ error: "réservé à l’équipe du cabinet" }, 403);
    const { nom } = await req.json().catch(() => ({ nom: "" }));
    const g = GUIDES[nom];
    if (!g) return json({ error: "guide inconnu" }, 404);
    return json({ titre: g.titre, html: g.html });
  } catch (e) { return json({ error: String(e) }, 500); }
});
