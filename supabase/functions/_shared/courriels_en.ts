// Modèles de courriel en anglais (clients dont la langue de correspondance est l'anglais). Même contenu que public/courriels-en.js : généré ensemble.
export const MODELES_EN: Record<string, { objet: string; texte: string }> = {
 "libre": {
  "objet": "",
  "texte": "Hello {prenom},\n\n\n\nThank you and have a great day,"
 },
 "demande_documents": {
  "objet": "Documents we need from you",
  "texte": "Hello {prenom},\n\nTo move forward with your file, we need the following documents:\n• \n• \n\nYou can upload them to your client portal or reply to this email with the attachments.\n\nThank you and have a great day,"
 },
 "relance_facture": {
  "objet": "Reminder: invoice {numero}",
  "texte": "Hello {prenom},\n\nUnless we are mistaken, invoice {numero} for {montant} has not been paid yet.\n\nYou can pay it online, by credit card or by Interac e-Transfer, at {lien}\n\nIf you have already paid, please disregard this message.\n\nThank you and have a great day,"
 },
 "relance_facture_finale": {
  "objet": "Final reminder: invoice {numero}",
  "texte": "Hello {prenom},\n\nDespite our reminders, invoice {numero} for {montant} is still unpaid.\n\nPlease pay it as soon as possible at {lien}. If you are having difficulty, simply reply to this email and we will find a solution together.\n\nThank you for your cooperation,"
 },
 "relance_contrat": {"objet": "Reminder: your service agreement to sign", "texte": "Hello {prenom},\n\nYour service agreement with Boujrad CPA Inc. has not been signed yet{echeance}.\n\nIt takes only a few minutes to read and sign in your client portal: {lien}\n(section « À payer et documents du cabinet », button « Lire et signer le contrat » — Read and sign the agreement)\n\nYou will receive this reminder every day until it is signed. Any questions? Simply reply to this email.\n\nThank you and have a great day,"},
 "relance_mr69": {
  "objet": "Reminder: Revenu Québec authorization to sign",
  "texte": "Hello {prenom},\n\nThe Revenu Québec authorization (MR-69) that allows us to represent you has not been signed yet.\n\nIt takes a few seconds to sign in your client portal: {lien}\n\nThank you and have a great day,"
 },
 "relance_arc": {
  "objet": "Reminder: add us as your representative in your CRA account",
  "texte": "Hello {prenom},\n\nThis is a reminder that, so we can represent you with the Canada Revenue Agency, you still need to add us as your representative in your CRA account.\n\n1. Sign in to My Business Account (or My Account for an individual).\n2. Go to “Authorize or manage representatives” (My Account: Profile › Representatives), then “Authorize a representative”.\n3. Enter our business number: {ne}, and check that the name shown is Boujrad CPA Inc.\n4. Choose level 2, no end date and online access (for a business: the full business number), then confirm.\n\nPlease let us know by reply email once it is done! If the business does not appear in your account, or if the CRA asks for additional information, please contact us.\n\nBest regards,"
 },
 "rappel_brouillon": {
  "objet": "Your {annee} income tax return: just one step left",
  "texte": "Hello {prenom},\n\nYou started filling out your {annee} income tax form in your client portal, but it has not been submitted yet.\n\nYou just need to finish it and click “Send”: {lien}\n\nThank you and have a great day,"
 },
 "portail_invitation": {
  "objet": "Your client portal access — {client}",
  "texte": "Hello {prenom},\n\nYour Business space for {client} is ready on the Boujrad CPA client portal. You will be able to upload your documents, view your returns and the amounts to pay, and write to us securely.\n\nTo activate it (2 minutes):\n1. Open this link: {lien}\n2. Create your account with your email address (or sign in if you already have one).\n3. If asked, enter your invitation code: {code}\n\nThe code can only be used once. If you have any questions, simply reply to this email.\n\nThank you and have a great day,"
 },
 "etat_compte": {
  "objet": "Your statement of account — {client}",
  "texte": "Hello {prenom},\n\nHere is your statement of account as of {date}.\n\n{liste}\n\nBalance due: {montant}\n\nYou can pay each invoice online using the link provided. If a payment has already been made, please disregard this message.\n\nThank you and have a great day,"
 },
 "fin_mandat": {
  "objet": "End of our engagement",
  "texte": "Hello {prenom},\n\nWe confirm the end of our engagement with {client} effective {date}.\n\nFrom that date, we will no longer prepare your returns or receive your documents. Pre-authorized debits, if any, have been stopped.\n\nWhat remains for you to do:\n• Remove our representative authorizations with the CRA and Revenu Québec, or ask your new accountant to replace them.\n• Tell us who to send your file to, if not already done.\n\nAny invoice for work already performed remains payable according to its terms.\n\nThank you for the trust you placed in us, and we wish you every success.\n\nBest regards,"
 },
 "accuse_reception": {
  "objet": "We have received your documents",
  "texte": "Hello {prenom},\n\nWe have received {quoi}, thank you!\n\nOur team is on it and will process them as soon as possible. We will contact you if any information or document is missing.\n\nYou can follow your file in your client portal: {lien}\n\nBest regards,"
 },
 "rdv_annulation": {
  "objet": "Cancellation of your appointment on {date}",
  "texte": "Hello {prenom},\n\nUnfortunately, we must cancel your appointment on {date}. We apologize for this change.\n\n\n\nTo choose another time that suits you: {lien}\n\nThank you for your understanding,"
 },
 "rdv_confirmation": {
  "objet": "Your appointment is confirmed — {date}",
  "texte": "Hello {prenom},\n\nYour appointment with Boujrad CPA Inc. is confirmed:\n\n{liste}\n\nTo cancel or change the time: {lien}\n\nSee you soon!"
 },
 "guide_lien": {
  "objet": "The guide you asked for",
  "texte": "Hello {prenom},\n\nHere is the guide that explains, step by step, how to do it: \n\nAll our guides are here: https://www.boujradcpa.com/guides/\n\nIf you get stuck at a step, reply to this email and tell us which one: we will help you.\n\nBest regards,"
 },
 "guide_payer": {
  "objet": "How to make your payment — {client}",
  "texte": "Hello {prenom},\n\nHere is how to make your payment online, through your bank:\n\nAmount: {montant}\nDue date: {echeance}\n\n1. In your online banking, add the payee indicated: \n2. Account number or payment code: \n3. Pay a few days before the due date: the payment counts on the date the government receives it.\n\nIn Quebec, the GST is paid to Revenu Québec together with the QST, in the same payment.\n\nOnce the payment is made, click “I made the payment” in your client portal: https://app.boujradcpa.com/portail.html\n\nThe full guide (in French): https://www.boujradcpa.com/guides/payer-arc-revenu-quebec.html\n\nThank you and have a great day,"
 },
 "guide_acomptes": {
  "objet": "Your {annee} tax instalments",
  "texte": "Hello {prenom},\n\nSince your tax is not fully withheld at source, you must pay it in advance through instalments.\n\nDates: March 15, June 15, September 15 and December 15.\nSuggested amounts:\n• CRA: \n• Revenu Québec: \n\nPaying the amounts shown on the reminders sent by the governments protects you from interest. If your income drops this year, write to us and we will recalculate the instalments.\n\nTo pay, choose the “instalments” payee for the CRA and for Revenu Québec in your online banking. The guide (in French): https://www.boujradcpa.com/guides/acomptes-provisionnels.html\n\nThank you and have a great day,"
 },
 "guide_registraire": {
  "objet": "Your business’s annual update with the Registraire des entreprises",
  "texte": "Hello {prenom},\n\nEvery year, your business must file an annual updating declaration with the Registraire des entreprises du Québec, even if nothing has changed.\n\n• If nothing has changed (address, directors, shareholders, activities): we file it together with your Quebec income tax return. Just confirm it to us.\n• If something has changed: tell us what changed and we will file the update online.\n\nCould you confirm that the information in the register is still accurate?\n\nThe guide (in French): https://www.boujradcpa.com/guides/mise-a-jour-registraire.html\n\nThank you and have a great day,"
 },
 "rappel_impots_particuliers": {
  "objet": "Your {annee} income tax return: April 30 deadline",
  "texte": "Hello {prenom},\n\nA quick reminder: the deadline to file your {annee} income tax return and pay your balance is April 30 (June 15 for the return if you or your spouse are self-employed, but the balance is still due on April 30).\n\nSo that we can prepare it on time, please upload all your documents to your client portal: https://app.boujradcpa.com/portail.html\n\nThe list of documents to provide: https://app.boujradcpa.com/documents-impots.html\n\nThank you and have a great day,"
 },
 "rappel_reer": {
  "objet": "RRSP contribution: deadline {date_reer}",
  "texte": "Hello {prenom},\n\nContributions made to your RRSP on or before {date_reer} are deductible for the year {annee_reer}.\n\nYour contribution limit is shown on your latest federal notice of assessment or in your CRA account (My Account). If you are hesitating between an RRSP, a TFSA or an FHSA, write to us: we will look at what is most advantageous for you.\n\nThank you and have a great day,"
 },
 "rappel_t4_releves": {
  "objet": "Your {annee} T4 slips and RL-1 slips",
  "texte": "Hello {prenom},\n\nThe {annee} T4 slips and RL-1 slips must be filed and given to your employees no later than the last day of February.\n\nTo prepare them, we need:\n• confirmation of your employee list for the year, with their current address;\n• taxable benefits, if any (vehicle, phone, insurance, etc.);\n• payments made to self-employed workers or subcontractors (for T4A slips, if applicable).\n\nPlease send us this information through your portal: https://app.boujradcpa.com/portail.html\n\nThank you and have a great day,"
 },
 "rappel_cnesst": {
  "objet": "{annee} Statement of Wages to the CNESST",
  "texte": "Hello {prenom},\n\nThe {annee} Statement of Wages must be sent to the CNESST before March 15. A late statement results in a penalty and interest.\n\nWe prepare it from your year-end slips. If not already done, please delegate access to us in MonEspace CNESST: the steps are here (in French): https://www.boujradcpa.com/guides/cnesst-employeur.html\n\nThank you and have a great day,"
 },
 "rappel_fin_exercice": {
  "objet": "Year-end of {client}: documents to send us",
  "texte": "Hello {prenom},\n\nThe fiscal year of {client} ended on {fin_exercice}. To prepare your financial statements and your T2 and CO-17 returns, please upload to your portal:\n• bank and credit card statements up to the year-end;\n• sales and purchase invoices not yet uploaded;\n• loan and line of credit statements as of the year-end date;\n• the list of unpaid customer and supplier accounts at year-end;\n• inventory, if applicable;\n• major contracts signed during the year (equipment purchase, lease, financing).\n\nThe corporation’s tax balance is due two or three months after the year-end, even if the return is filed later. We will give you the amount to pay.\n\nPortal: https://app.boujradcpa.com/portail.html\n\nThank you and have a great day,"
 },
 "rappel_acomptes": {
  "objet": "Reminder: tax instalment due {date_acompte}",
  "texte": "Hello {prenom},\n\nA quick reminder: your tax instalment is due on {date_acompte}.\n\n• CRA: \n• Revenu Québec: \n\nChoose the “instalments” payee in your online banking. The guide (in French): https://www.boujradcpa.com/guides/acomptes-provisionnels.html\n\nThank you and have a great day,"
 },
 "rappel_documents_periode": {
  "objet": "Documents for the period to upload",
  "texte": "Hello {prenom},\n\nTo prepare your GST and QST returns and keep your books up to date, please upload all the documents for the period to your portal:\n• bank and credit card statements;\n• sales invoices;\n• purchase invoices and receipts.\n\nUpload them all at once, then click “I’m done”: https://app.boujradcpa.com/portail.html\n\nReturn deadline: {echeance}\n\nThank you and have a great day,"
 },
 "avis_cotisation_recu": {
  "objet": "Your notice of assessment",
  "texte": "Hello {prenom},\n\nWe have received your notice of assessment and compared it with the return that was filed.\n\n• The result matches: no action is required on your part.\n\n(keep only one of the two options)\n\n• The government made a change: {changement}. We will explain what changed and, if needed, take the steps to correct it.\n\nKeep this notice with your tax documents.\n\nThank you and have a great day,"
 },
 "declaration_transmise": {
  "objet": "Your return has been filed",
  "texte": "Hello {prenom},\n\nYour return was filed with the government today.\n\nResult: \nAmount to pay or to receive: {montant}\nPayment deadline: {echeance}\n\nYou will receive a notice of assessment in the coming weeks. Please send it to us through your portal when you receive it: we will review it.\n\nThank you and have a great day,"
 },
 "demande_renseignements": {
  "objet": "A question about your file",
  "texte": "Hello {prenom},\n\nWhile preparing your file, we need a clarification:\n\n• \n\nCould you answer us in your client portal, with supporting documents if needed? https://app.boujradcpa.com/portail.html\n\nThank you and have a great day,"
 },
 "commande_recue": {
  "objet": "We have received your order {numero}",
  "texte": "Hello {prenom},\n\nWe have received your order {numero}: {service}.\n\n{suite}\n\nYou can follow your order in your client portal: {lien}\n\nThank you for your trust,"
 },
 "commande_prix": {
  "objet": "Your price: {service}",
  "texte": "Hello {prenom},\n\nWe have reviewed your request {numero} ({service}).\n\nProposed price: {montant}, taxes included.\n\n{message}\n\nTo accept this price and start the work, open your client portal: {lien}\nYour card will be saved, but it will only be charged when the work is delivered. No work begins before your approval.\n\nThank you and have a great day,"
 },
 "commande_livree": {
  "objet": "Your order {numero} is complete",
  "texte": "Hello {prenom},\n\nThe work for your order {numero} ({service}) is complete.\n\nWe charged {montant} to your card {carte}. Your invoice {facture} is in your client portal{livres}: {lien}\n\nThank you for your trust,"
 }
};
