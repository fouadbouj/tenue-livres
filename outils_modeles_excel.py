from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter as L
A='Arial';F=lambda **k:Font(name=A,**{'size':10,**k})
JAUNE=PatternFill('solid',fgColor='FFF4D6');ENTETE=PatternFill('solid',fgColor='0B1626');GRIS=PatternFill('solid',fgColor='F1F4F8')
bord=Border(bottom=Side(style='thin',color='D5DEEB'))
MONEY='#,##0.00 $;(#,##0.00 $);"-"'
def entete(ws,row,cols):
    for i,t in enumerate(cols,1):
        c=ws.cell(row,i,t);c.font=F(bold=True,color='FFFFFF');c.fill=ENTETE;c.alignment=Alignment(wrap_text=True,vertical='center')
def titre(ws,t,s):
    ws['A1']=t;ws['A1'].font=F(bold=True,size=15);ws['A2']=s;ws['A2'].font=F(italic=True,color='41506A')
def largeurs(ws,w):
    for i,x in enumerate(w,1):ws.column_dimensions[L(i)].width=x
def saisie(ws,r1,r2,c1,c2,fmt=None):
    for r in range(r1,r2+1):
        for c in range(c1,c2+1):
            x=ws.cell(r,c);x.fill=JAUNE;x.font=F(color='0000FF');x.border=bord
            if fmt and c in fmt:x.number_format=fmt[c]

def travailleur_autonome(path):
    CAT=['Publicité et promotion','Repas et frais de représentation (50 % déductible)','Assurances (entreprise)','Intérêts et frais bancaires','Taxes d’affaires, permis, cotisations professionnelles','Frais de bureau (papeterie, logiciels, abonnements)','Fournitures','Honoraires professionnels (comptable, avocat)','Loyer d’un local','Entretien et réparations','Salaires et avantages versés','Sous-traitance','Frais de déplacement (hébergement, transport, stationnement)','Téléphone cellulaire et Internet (part affaires)','Livraison, transport, messagerie','Achats de marchandises revendues','Formation','Petit outillage et équipement de moins de 500 $','Équipement de plus de 500 $ (ordinateur, outils, mobilier)','Autres dépenses (précisez)']
    wb=Workbook();ws=wb.active;ws.title='Mode d’emploi'
    titre(ws,'Travailleur autonome — revenus et dépenses de l’année','Boujrad CPA Inc. · à remplir et à déposer dans votre portail client avec vos documents')
    lignes=['Comment remplir ce fichier',
     '1. Remplissez seulement les cases jaunes. Les autres cases se calculent toutes seules.',
     '2. Onglet « Revenus » : une ligne par facture ou par dépôt (ou un total par mois si c’est plus simple).',
     '3. Onglet « Dépenses » : une ligne par dépense, avec la catégorie choisie dans la liste. Inscrivez le montant AVANT taxes, puis la TPS et la TVQ payées.',
     '4. Onglet « Véhicule » : kilomètres de l’année et dépenses de votre véhicule, si vous l’utilisez pour le travail.',
     '5. Onglet « Bureau à domicile » : seulement si vous travaillez à partir de chez vous dans une pièce réservée au travail.',
     '6. L’onglet « Sommaire » montre votre état des résultats. Vérifiez-le, puis déposez le fichier dans votre portail.',
     '',
     'Les lignes grises en italique sont des exemples : remplacez-les ou effacez-les.',
     'Gardez vos factures et reçus pendant 6 ans : les gouvernements peuvent les demander. Pas besoin de nous les envoyer tous si ce fichier est complet, sauf si nous vous les demandons.',
     'Inscrits aux fichiers de la TPS et de la TVQ? Inscrivez les taxes perçues (Revenus) et payées (Dépenses) : nous en avons besoin pour vos déclarations de taxes.',
     'Une question? Écrivez-nous dans votre portail client.']
    for i,t in enumerate(lignes,4):
        c=ws.cell(i,1,t);c.font=F(bold=(i==4),size=11 if i==4 else 10);c.alignment=Alignment(wrap_text=True)
    ws['A17']='Légende';ws['A17'].font=F(bold=True);ws['A18']='Case à remplir';ws['A18'].fill=JAUNE;ws['A18'].font=F(color='0000FF');ws['A19']='Calculé automatiquement';ws['A19'].font=F()
    largeurs(ws,[120])
    # Paramètres
    p=wb.create_sheet('Paramètres');titre(p,'Liste des catégories de dépenses','Utilisée par la colonne « Catégorie » de l’onglet Dépenses. Vous pouvez ajouter des catégories à la fin.')
    for i,c in enumerate(CAT,4):p.cell(i,1,c).font=F()
    largeurs(p,[60]);N=len(CAT)+3+10
    # Revenus
    r=wb.create_sheet('Revenus');titre(r,'Revenus de l’année','Montants AVANT taxes. TPS et TVQ perçues seulement si vous êtes inscrit.')
    entete(r,4,['Date','Client ou source','Description','Montant avant taxes','TPS perçue','TVQ perçue','Total reçu'])
    R1,R2=5,404
    saisie(r,R1,R2,1,6,{1:'yyyy-mm-dd',4:MONEY,5:MONEY,6:MONEY})
    ex=['2025-01-15','Client exemple inc.','Facture 001 — services de janvier',1000,50,99.75]
    for c,v in enumerate(ex,1):
        x=r.cell(R1,c,v);x.font=F(italic=True,color='808080')
    r.cell(R1,1).value=__import__('datetime').date(2025,1,15)
    for i in range(R1,R2+1):
        x=r.cell(i,7,f'=IF(D{i}="","",D{i}+E{i}+F{i})');x.number_format=MONEY;x.font=F()
    r.cell(R2+2,3,'Total').font=F(bold=True)
    for c in 'DEFG':
        x=r[f'{c}{R2+2}'];x.value=f'=SUM({c}{R1}:{c}{R2})';x.number_format=MONEY;x.font=F(bold=True)
    largeurs(r,[13,30,44,18,14,14,16]);r.freeze_panes='A5'
    # Dépenses
    d=wb.create_sheet('Dépenses');titre(d,'Dépenses d’entreprise de l’année','Montant AVANT taxes, puis TPS et TVQ payées (inscrites sur le reçu). Pas de dépenses personnelles.')
    entete(d,4,['Date','Fournisseur','Description','Catégorie (choisir dans la liste)','Montant avant taxes','TPS payée','TVQ payée','Total payé'])
    D1,D2=5,604
    saisie(d,D1,D2,1,7,{1:'yyyy-mm-dd',5:MONEY,6:MONEY,7:MONEY})
    ex=[__import__('datetime').date(2025,2,3),'Bureau en Gros','Papier et cartouches d’encre','Frais de bureau (papeterie, logiciels, abonnements)',80,4,7.98]
    for c,v in enumerate(ex,1):
        x=d.cell(D1,c,v);x.font=F(italic=True,color='808080')
    for i in range(D1,D2+1):
        x=d.cell(i,8,f'=IF(E{i}="","",E{i}+F{i}+G{i})');x.number_format=MONEY;x.font=F()
    dv=DataValidation(type='list',formula1=f"=Paramètres!$A$4:$A${N}",allow_blank=True,showErrorMessage=False);d.add_data_validation(dv);dv.add(f'D{D1}:D{D2}')
    d.cell(D2+2,3,'Total').font=F(bold=True)
    for c in 'EFGH':
        x=d[f'{c}{D2+2}'];x.value=f'=SUM({c}{D1}:{c}{D2})';x.number_format=MONEY;x.font=F(bold=True)
    largeurs(d,[13,26,38,46,18,13,13,15]);d.freeze_panes='A5'
    # Véhicule
    v=wb.create_sheet('Véhicule');titre(v,'Véhicule utilisé pour le travail','Seulement la part « affaires » est déductible. Le trajet maison-travail habituel n’est pas un déplacement d’affaires.')
    rows=[('Kilomètres parcourus dans l’année (total)',None,'km'),('Kilomètres pour le travail',None,'km'),('Part affaires','=IF(B4>0,B5/B4,0)','%'),(None,None,None),
          ('Essence',None,'$'),('Entretien et réparations',None,'$'),('Assurance auto',None,'$'),('Immatriculation et permis',None,'$'),('Intérêts sur le prêt auto',None,'$'),('Location (si le véhicule est loué)',None,'$'),('Stationnement et péages pour le travail (100 % déductible, à inscrire aussi ici)',None,'$'),
          ('Total des dépenses du véhicule','=SUM(B8:B13)','$'),('Part déductible des dépenses','=B15*B6+B14','$'),
          (None,None,None),('Achat du véhicule cette année? Prix d’achat et date (nous calculerons l’amortissement)',None,'t')]
    for i,(t,f,u) in enumerate(rows,4):
        if t is None:continue
        v.cell(i,1,t).font=F(bold=i in(15,16));c=v.cell(i,2,f)
        if f:c.font=F(bold=i in(15,16))
        else:c.fill=JAUNE;c.font=F(color='0000FF')
        c.number_format='0.0%' if u=='%' else ('#,##0' if u=='km' else ('@' if u=='t' else MONEY))
    v.cell(15,1).value='Total des dépenses (sans stationnement)';v['B15']='=SUM(B8:B13)';v['B16']='=B15*B6+B14'
    v['C16']='Le stationnement et les péages pour le travail sont comptés à 100 %.';v['C16'].font=F(italic=True,color='41506A')
    largeurs(v,[78,22,60])
    # Bureau à domicile
    b=wb.create_sheet('Bureau à domicile');titre(b,'Bureau à domicile','Seulement si la pièce sert uniquement au travail et que c’est votre principal lieu de travail (ou pour rencontrer des clients régulièrement).')
    rows=[('Superficie du bureau (pi² ou m²)',None,'n'),('Superficie totale du logement (même unité)',None,'n'),('Part du bureau','=IF(B5>0,B4/B5,0)','%'),(None,None,None),
          ('Loyer (si locataire)',None,'$'),('Électricité et chauffage',None,'$'),('Assurance habitation',None,'$'),('Intérêts hypothécaires (si propriétaire)',None,'$'),('Taxes municipales et scolaires (si propriétaire)',None,'$'),('Entretien et réparations du logement',None,'$'),
          ('Total des dépenses du logement','=SUM(B8:B13)','$'),('Part déductible (avant les limites fiscales)','=B14*B6','$')]
    for i,(t,f,u) in enumerate(rows,4):
        if t is None:continue
        b.cell(i,1,t).font=F(bold=i in(14,15));c=b.cell(i,2,f)
        if f:c.font=F(bold=i in(14,15))
        else:c.fill=JAUNE;c.font=F(color='0000FF')
        c.number_format='0.0%' if u=='%' else ('#,##0' if u=='n' else MONEY)
    b['A17']='La déduction ne peut pas créer ou augmenter une perte : nous appliquerons les limites dans votre déclaration.';b['A17'].font=F(italic=True,color='41506A')
    largeurs(b,[60,20])
    # Sommaire
    s=wb.create_sheet('Sommaire');titre(s,'Sommaire — état des résultats','Calculé automatiquement à partir des autres onglets. Ne rien inscrire ici.')
    s['A4']='Revenus (avant taxes)';s['B4']=f"=Revenus!D{R2+2}"
    s['A6']='Dépenses';s['A6'].font=F(bold=True)
    row=7
    for c in CAT:
        s.cell(row,1,c).font=F()
        x=s.cell(row,2,f'=SUMIF(Dépenses!$D${D1}:$D${D2},Paramètres!A{CAT.index(c)+4},Dépenses!$E${D1}:$E${D2})');x.number_format=MONEY;x.font=F();row+=1
    s.cell(row,1,'Dépenses sans catégorie (à classer)').font=F(color='C0392B');x=s.cell(row,2,f'=Dépenses!E{D2+2}-SUM(B7:B{row-1})');x.number_format=MONEY;x.font=F(color='C0392B');row+=1
    s.cell(row,1,'Véhicule (part déductible)').font=F();x=s.cell(row,2,"=Véhicule!B16");x.number_format=MONEY;x.font=F(color='008000');row+=1
    s.cell(row,1,'Bureau à domicile (part déductible, avant limites)').font=F();x=s.cell(row,2,"='Bureau à domicile'!B15");x.number_format=MONEY;x.font=F(color='008000');row+=1
    tot=row+1
    s.cell(tot,1,'Total des dépenses').font=F(bold=True);x=s.cell(tot,2,f'=SUM(B7:B{row-1})');x.number_format=MONEY;x.font=F(bold=True)
    s.cell(tot+1,1,'Moins : la moitié des repas et frais de représentation (non déductible)').font=F();x=s.cell(tot+1,2,f'=-B{7+CAT.index("Repas et frais de représentation (50 % déductible)")}/2');x.number_format=MONEY;x.font=F()
    s.cell(tot+2,1,'Moins : équipement de plus de 500 $ (amorti, calculé par nous)').font=F();x=s.cell(tot+2,2,f'=-B{7+CAT.index("Équipement de plus de 500 $ (ordinateur, outils, mobilier)")}');x.number_format=MONEY;x.font=F()
    s.cell(tot+4,1,'Bénéfice net approximatif (avant amortissement)').font=F(bold=True,size=12)
    x=s.cell(tot+4,2,f'=B4-B{tot}-B{tot+1}-B{tot+2}');x.number_format=MONEY;x.font=F(bold=True,size=12)
    s.cell(tot+6,1,'TPS perçue / payée').font=F();x=s.cell(tot+6,2,f'=Revenus!E{R2+2}');x.number_format=MONEY;x=s.cell(tot+6,3,f'=Dépenses!F{D2+2}');x.number_format=MONEY
    s.cell(tot+7,1,'TVQ perçue / payée').font=F();x=s.cell(tot+7,2,f'=Revenus!F{R2+2}');x.number_format=MONEY;x=s.cell(tot+7,3,f'=Dépenses!G{D2+2}');x.number_format=MONEY
    s.cell(tot+9,1,'Ce sommaire est une aide : le montant final est établi par Boujrad CPA dans votre déclaration.').font=F(italic=True,color='41506A')
    for c in (s['B4'],):c.number_format=MONEY;c.font=F(bold=True,color='008000')
    s['A4'].font=F(bold=True)
    largeurs(s,[62,20,16])
    for w in wb.worksheets:
        for row_ in w.iter_rows():
            for c in row_:
                if c.font.name!=A:c.font=F()
    wb.move_sheet('Sommaire',offset=-(len(wb.sheetnames)-2))
    wb.move_sheet('Paramètres',offset=len(wb.sheetnames))
    wb.save(path)

def location(path):
    wb=Workbook();ws=wb.active;ws.title='Mode d’emploi'
    titre(ws,'Immeuble locatif — revenus et dépenses de l’année','Boujrad CPA Inc. · un onglet par immeuble (copiez l’onglet « Immeuble 1 » au besoin)')
    for i,t in enumerate(['1. Remplissez seulement les cases jaunes, un onglet par immeuble.','2. Revenus : loyers reçus pour chaque logement. Dépenses : total de l’année par type.',
        '3. Réparations majeures ou améliorations (toit, fenêtres, rénovation de cuisine…) : inscrivez-les dans le tableau du bas. Nous déciderons si elles sont déductibles ou à amortir.',
        '4. Vous habitez une partie de l’immeuble? Inscrivez la part louée (%) : seules les dépenses de cette part sont déductibles.',
        'Gardez vos factures et vos baux pendant 6 ans.'],4):
        c=ws.cell(i,1,t);c.font=F();c.alignment=Alignment(wrap_text=True)
    largeurs(ws,[120])
    s=wb.create_sheet('Immeuble 1');titre(s,'Immeuble 1','Adresse :');s['B2'].fill=JAUNE;s['B2'].font=F(color='0000FF')
    s['A4']='Part de l’immeuble louée (%)';s['B4']=1;s['B4'].number_format='0%';s['B4'].fill=JAUNE;s['B4'].font=F(color='0000FF')
    entete(s,6,['Logement','Loyer mensuel','Mois loués dans l’année','Loyers reçus'])
    for i in range(7,17):
        for c in (1,2,3):
            x=s.cell(i,c);x.fill=JAUNE;x.font=F(color='0000FF')
        s.cell(i,2).number_format=MONEY;x=s.cell(i,4,f'=IF(B{i}="","",B{i}*C{i})');x.number_format=MONEY
    for c,v in zip((1,2,3),('Logement 1 (exemple)',950,12)):
        x=s.cell(7,c,v);x.font=F(italic=True,color='808080')
    s['A17']='Autres revenus (stationnement, buanderie…)';x=s['D17'];x.fill=JAUNE;x.font=F(color='0000FF');x.number_format=MONEY
    s['A18']='Total des revenus';s['A18'].font=F(bold=True);s['D18']='=SUM(D7:D17)';s['D18'].number_format=MONEY;s['D18'].font=F(bold=True)
    DEP=['Taxes municipales et scolaires','Assurance','Intérêts hypothécaires (pas le capital)','Électricité et chauffage (payés par vous)','Entretien et petites réparations','Déneigement, entretien du terrain','Frais de gestion et de publicité','Honoraires (comptable, avocat, TAL)','Frais de déplacement pour l’immeuble','Autres (précisez)']
    entete(s,20,['Dépense de l’année','Montant'])
    for i,t in enumerate(DEP,21):
        s.cell(i,1,t).font=F();x=s.cell(i,2);x.fill=JAUNE;x.font=F(color='0000FF');x.number_format=MONEY
    e=21+len(DEP)
    s.cell(e,1,'Total des dépenses').font=F(bold=True);x=s.cell(e,2,f'=SUM(B21:B{e-1})');x.number_format=MONEY;x.font=F(bold=True)
    s.cell(e+1,1,'Part déductible (selon la part louée)').font=F();x=s.cell(e+1,2,f'=B{e}*B4');x.number_format=MONEY
    s.cell(e+3,1,'Revenu net approximatif (avant amortissement)').font=F(bold=True,size=12);x=s.cell(e+3,2,f'=D18-B{e+1}');x.number_format=MONEY;x.font=F(bold=True,size=12)
    m=e+5;entete(s,m,['Réparations majeures et améliorations','Date','Montant'])
    for i in range(m+1,m+8):
        for c in (1,2,3):
            x=s.cell(i,c);x.fill=JAUNE;x.font=F(color='0000FF')
        s.cell(i,2).number_format='yyyy-mm-dd';s.cell(i,3).number_format=MONEY
    largeurs(s,[48,18,22,16])
    wb.save(path)
def emploi(path):
    wb=Workbook();ws=wb.active;ws.title='Mode d’emploi'
    titre(ws,'Salarié — dépenses d’emploi (T777 / TP-59)','Boujrad CPA Inc. · seulement si votre employeur a signé le formulaire T2200 (fédéral) et TP-64.3 (Québec)')
    for i,t in enumerate(['1. Ces dépenses sont déductibles seulement si votre contrat d’emploi vous oblige à les payer et que votre employeur ne vous les rembourse pas.',
        '2. Déposez aussi dans votre portail les formulaires T2200 et TP-64.3 signés par votre employeur. Sans eux, nous ne pouvons pas réclamer ces dépenses.',
        '3. Remplissez seulement les cases jaunes. Les dépenses remboursées par l’employeur ne doivent pas être inscrites.',
        '4. Travail à domicile : la pièce doit être l’endroit où vous travaillez principalement (plus de 50 % du temps), ou servir seulement au travail pour rencontrer des clients.',
        '5. Salarié à commission? Indiquez-le : d’autres dépenses deviennent admissibles (publicité, représentation, assurance et taxes du logement).',
        'Gardez vos reçus pendant 6 ans.'],4):
        c=ws.cell(i,1,t);c.font=F();c.alignment=Alignment(wrap_text=True)
    largeurs(ws,[120])
    s=wb.create_sheet('Dépenses d’emploi');titre(s,'Dépenses d’emploi de l’année','Montants payés par vous, non remboursés par l’employeur')
    s['A4']='Êtes-vous payé à commission? (oui / non)';s['B4']='non';s['B4'].fill=JAUNE;s['B4'].font=F(color='0000FF')
    dv=DataValidation(type='list',formula1='"oui,non"',allow_blank=True);s.add_data_validation(dv);dv.add('B4')
    entete(s,6,['Bureau à domicile','Valeur'])
    B=[('Superficie de l’espace de travail (pi² ou m²)','n'),('Superficie totale du logement (même unité)','n'),('Électricité, chauffage et eau','$'),('Loyer (si locataire)','$'),('Entretien et petites réparations','$'),('Assurance habitation (commission seulement)','$'),('Taxes municipales et scolaires (commission seulement)','$')]
    for i,(t,u) in enumerate(B,7):
        s.cell(i,1,t).font=F();x=s.cell(i,2);x.fill=JAUNE;x.font=F(color='0000FF');x.number_format='#,##0' if u=='n' else MONEY
    s['A14']='Part du logement';s['B14']='=IF(B8>0,B7/B8,0)';s['B14'].number_format='0.0%'
    s['A15']='Bureau à domicile déductible (approximatif)';s['A15'].font=F(bold=True)
    s['B15']='=(B9+B10+B11+IF(LOWER(B4)="oui",B12+B13,0))*B14';s['B15'].number_format=MONEY;s['B15'].font=F(bold=True)
    entete(s,17,['Véhicule','Valeur'])
    V=[('Kilomètres parcourus dans l’année (total)','n'),('Kilomètres pour le travail (pas le trajet maison-travail habituel)','n'),('Essence','$'),('Entretien et réparations','$'),('Assurance auto','$'),('Immatriculation et permis','$'),('Intérêts sur le prêt auto ou location','$'),('Stationnement pour le travail (100 %)','$')]
    for i,(t,u) in enumerate(V,18):
        s.cell(i,1,t).font=F();x=s.cell(i,2);x.fill=JAUNE;x.font=F(color='0000FF');x.number_format='#,##0' if u=='n' else MONEY
    s['A26']='Véhicule déductible (approximatif)';s['A26'].font=F(bold=True);s['B26']='=IF(B18>0,B19/B18,0)*SUM(B20:B24)+B25';s['B26'].number_format=MONEY;s['B26'].font=F(bold=True)
    entete(s,28,['Autres dépenses','Montant'])
    O=['Fournitures consommées au travail (papeterie, encre…)','Cellulaire : part des frais d’utilisation pour le travail','Frais de déplacement (hébergement, transport, pas les repas de midi)','Salaire d’un adjoint (si exigé par le contrat)','Publicité et promotion (commission seulement)','Repas et représentation avec des clients (commission seulement, 50 %)','Autres (précisez)']
    for i,t in enumerate(O,29):
        s.cell(i,1,t).font=F();x=s.cell(i,2);x.fill=JAUNE;x.font=F(color='0000FF');x.number_format=MONEY
    s['A37']='Total approximatif des dépenses d’emploi';s['A37'].font=F(bold=True,size=12)
    s['B37']='=B15+B26+B29+B30+B31+B32+IF(LOWER(B4)="oui",B33+B34/2,0)+B35';s['B37'].number_format=MONEY;s['B37'].font=F(bold=True,size=12)
    s['A39']='Ce total est une aide : nous appliquerons les règles et les limites fiscales dans votre déclaration.';s['A39'].font=F(italic=True,color='41506A')
    largeurs(s,[72,20])
    wb.save(path)
emploi('/tmp/xl/Depenses-emploi-T777-TP59.xlsx')
travailleur_autonome('/tmp/xl/Travailleur-autonome-revenus-depenses.xlsx');location('/tmp/xl/Immeuble-locatif-revenus-depenses.xlsx');print('ok')
