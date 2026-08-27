import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenHeader } from '../../components/layout/ScreenHeader';
import { HeaderActionsMenu } from '../../components/layout/HeaderActionsMenu';
import { Colors } from '../../constants/Colors';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../context/LanguageContext';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Step {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  description: string;
  tip?: string;
}

interface Chapter {
  id: string;
  chapterIcon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  subtitle: string;
  color: string;
  steps: Step[];
}

type LangCode = 'fr' | 'en' | 'ma';

// ─── French Content ───────────────────────────────────────────────────────────
const CHAPTERS_FR: Chapter[] = [
  {
    id: 'overview',
    chapterIcon: 'domain',
    title: 'Bienvenue dans Syndikna',
    subtitle: 'Comprendre l\'application en 2 minutes',
    color: '#4A3AFF',
    steps: [
      {
        icon: 'domain',
        title: 'À quoi sert Syndikna ?',
        description:
          'Syndikna est votre outil professionnel pour la gestion de copropriétés et biens immobiliers. Il centralise vos résidences, immeubles, appartements, locataires, paiements et dépenses en un seul endroit sécurisé.',
      },
      {
        icon: 'sitemap-outline',
        title: 'Comment vos biens sont organisés',
        description:
          'L\'application s’organise en 3 niveaux clairs :\n\n🏢 Résidence - Ensemble immobilier (ex. Résidence Al Amal)\n🏛️ Immeuble - Bâtiment au sein de la résidence\n🚪 Appartement / Bureau - Unité locative dans l\'immeuble\n\nCommencez toujours par créer une Résidence, puis vos Immeubles, puis vos Appartements.',
        tip: 'Vous pouvez ajouter des appartements directement depuis la fiche de chaque immeuble.',
      },
      {
        icon: 'view-dashboard-outline',
        title: 'Se repérer dans l\'application',
        description:
          'La barre de navigation vous donne un accès rapide à :\n\n📊 Tableau de bord - Synthèse globale et alertes retards\n🏢 Propriétés - Gestion des résidences, immeubles et appartements\n💰 Financier - Analyse de trésorerie par période\n🧾 Dépenses - Suivi des charges de copropriété\n💳 Paiements - Saisie rapide des règlements mensuels\n⚙️ Paramètres - Personnalisation et gestion de compte',
      },
    ],
  },
  {
    id: 'first-steps',
    chapterIcon: 'plus-box-multiple-outline',
    title: 'Premiers pas',
    subtitle: 'Créer vos premières résidences et immeubles',
    color: '#0288D1',
    steps: [
      {
        icon: 'home-city-outline',
        title: 'Étape 1 - Créer une Résidence',
        description:
          'Allez dans Propriétés → Résidences, puis appuyez sur le bouton +.\n\nRemplissez :\n• Le nom de la résidence\n• L\'adresse exacte\n• Le nombre d\'immeubles prévus\n• Le montant syndic par défaut (optionnel)\n\nAppuyez sur "Créer la résidence".',
        tip: 'Le tarif syndic par défaut s\'appliquera automatiquement lors de la création de nouveaux appartements.',
      },
      {
        icon: 'office-building-plus',
        title: 'Étape 2 - Ajouter un Immeuble',
        description:
          'Dans votre résidence, appuyez sur + Immeuble (ou allez dans Propriétés → Immeubles → +).\n\nRenseignez :\n• Nom de l\'immeuble\n• Nombre d\'étages (ex. 4 pour RDC + 4 étages)\n• Nombre d\'appartements\n• Tarif syndic propre à l\'immeuble\n\n⚠️ Le nombre d\'étages configuré détermine les choix disponibles lors de la création d\'appartements.',
        tip: 'Vous pouvez joindre une photo de l\'immeuble depuis le bouton de modification.',
      },
      {
        icon: 'door-open',
        title: 'Étape 3 - Ajouter des Appartements & Bureaux',
        description:
          'Depuis la fiche d\'un immeuble, appuyez sur + Appartement.\n\nSélectionnez le type :\n🏠 Appartement - unité résidentielle\n🏢 Bureau - unité professionnelle\n\nRenseignez :\n• N° d\'unité (ex. Apt 12, Bureau 3)\n• Étage (liste déroulante adaptée à l\'immeuble)\n• Nom du locataire et contact\n• Montants (Frais de syndic et/ou Loyer)\n• Fréquence de paiement (Mensuelle ou Annuelle)',
        tip: 'Le formulaire affiche votre quota disponible en temps réel via un bandeau explicatif.',
      },
    ],
  },
  {
    id: 'tenants',
    chapterIcon: 'account-group-outline',
    title: 'Gérer les Locataires & Contrats',
    subtitle: 'Suivi des occupants et relances',
    color: '#00838F',
    steps: [
      {
        icon: 'card-account-details-outline',
        title: 'Fiche locataire & contrat',
        description:
          'Pour chaque unité, enregistrez :\n• Nom complet du locataire\n• Téléphone et contact\n• Dates de début et fin de contrat\n• Justificatif ou contrat au format PDF\n\nSi l\'unité est libre, cochez l\'option "Vacant". L\'unité sera identifiée clairement dans vos tableaux.',
        tip: 'Les appartements vacants sont exclus des calculs de retards et signalés par un badge spécifique.',
      },
      {
        icon: 'bell-ring-outline',
        title: 'Suivi des retardataires',
        description:
          'Les appartements en retard de paiement apparaissent clairement dans le système.\n\nVous pouvez les filtrer en un clic grâce au bouton "Retardataires" sur la liste des appartements et dans le tableau de bord.',
      },
      {
        icon: 'whatsapp',
        title: 'Relance directe via WhatsApp',
        description:
          'Depuis la fiche d\'un appartement retardataire, appuyez sur l\'icône WhatsApp.\n\nUn message personnalisé est automatiquement généré avec le nom du locataire, le mois impayé et le montant exact dû. Validez et envoyez en un instant.',
        tip: 'Vous pouvez personnaliser le texte de relance par défaut dans Paramètres → WhatsApp.',
      },
    ],
  },
  {
    id: 'payments',
    chapterIcon: 'cash-check',
    title: 'Paiements & Recouvrement',
    subtitle: 'Saisie des encaissements et bilans',
    color: '#2E7D32',
    steps: [
      {
        icon: 'cash-check',
        title: 'Saisir les paiements mensuels',
        description:
          'Allez dans "Gestion des paiements" (icône de paiement dans la barre de navigation).\n\n1. Sélectionnez l\'immeuble et le mois concerné\n2. Cochez les appartements ayant réglé leur cotisation\n3. Indiquez la date, le montant et le mode de règlement (Espèces, Virement, Chèque)\n4. Enregistrez les paiements en une fois.',
        tip: 'Vous pouvez également saisir les règlements séparés du Loyer et des Frais de syndic.',
      },
      {
        icon: 'finance',
        title: 'Analyse financière périodique',
        description:
          'L\'écran Financier analyse la trésorerie sur un mois ou une année (encaissé, impayés, dépenses, net).\n\nVoir le chapitre « Financier » pour les filtres, KPI, graphiques et la liste des impayés.',
      },
      {
        icon: 'file-export-outline',
        title: 'Rapports PDF & Exports Excel',
        description:
          'Générez vos comptes rendus financiers à tout moment :\n📄 PDF - Rapport officiel mis en page pour vos réunions de copropriété\n📊 Excel - Fichier complet pour votre comptabilité',
      },
    ],
  },
  {
    id: 'financial',
    chapterIcon: 'chart-timeline-variant',
    title: 'Financier - Analyse de trésorerie',
    subtitle: 'Vue périodique des encaissements et charges',
    color: '#1565C0',
    steps: [
      {
        icon: 'chart-box-outline',
        title: 'À quoi sert l\'écran Financier ?',
        description:
          'Financier sert à analyser la trésorerie sur une période (mois ou année) : combien a été encaissé, ce qui reste dû, ce qui a été dépensé, et le net.\n\nCe n\'est pas un clone du Tableau de bord. Le Dashboard suit le quotidien et les alertes ; Financier répond à la question « bilan cash sur cette période ».',
      },
      {
        icon: 'calendar-range',
        title: 'Filtre période & site',
        description:
          'Une seule ligne en haut pilote tous les chiffres :\n• Mode Mois ou Année\n• Mois (si mode mois) + année\n\nLe filtre site (résidence ou immeuble) restreint l\'analyse au périmètre choisi. Sans filtre, la vue couvre tout le portefeuille.',
        tip: 'Changer la période ou le site recalcule ensemble les KPI, graphiques et la liste d\'impayés.',
      },
      {
        icon: 'view-dashboard-variant',
        title: 'Les 4 indicateurs (KPI)',
        description:
          'Quatre cartes résument la période filtrée :\n• Encaissé - montants reçus\n• Impayé / Retard - montants encore dus\n• Dépenses - charges enregistrées sur la période\n• Net - encaissé moins dépenses\n\nAppuyez sur Impayé / Retard pour ouvrir la Gestion des paiements, filtrée sur les impayés/retards de la période et du site sélectionnés.',
      },
      {
        icon: 'chart-bar',
        title: 'Ancienneté & graphiques',
        description:
          'Buckets d\'ancienneté des créances :\n• 0-30 jours\n• 31-60 jours\n• 60+ jours\n\nGraphiques :\n• Encaissé vs dépenses (évolution sur l\'année)\n• Dépenses par catégorie - affiché seulement s\'il y a assez de données (≥ 2 catégories avec montants) ; sinon un état vide.',
      },
      {
        icon: 'clipboard-list-outline',
        title: 'Liste des impayés à relancer',
        description:
          'La liste « Impayés à suivre » regroupe les unités non réglées pour la période / le site.\n\nAppuyez sur une ligne pour ouvrir l\'écran de paiement de cette unité.',
        tip: 'Pas de WhatsApp sur Financier pour le moment - relancez depuis la fiche appartement ou la Gestion des paiements.',
      },
    ],
  },
  {
    id: 'expenses',
    chapterIcon: 'receipt-text-outline',
    title: 'Dépenses & Charges',
    subtitle: 'Comptabilité des dépenses de copropriété',
    color: '#D84315',
    steps: [
      {
        icon: 'receipt-text-outline',
        title: 'Enregistrer une dépense',
        description:
          'Allez dans Dépenses → + .\n\nRemplissez :\n• Intitulé (ex. Entretien ascenseur, Éclairage escalier)\n• Montant engagé\n• Catégorie (Maintenance, Électricité, Assurance…)\n• Date de facture\n• Photo du reçu ou de la facture PDF',
        tip: 'Chaque dépense est automatiquement déduite des recettes dans le calcul du solde réel du syndic.',
      },
    ],
  },
  {
    id: 'import',
    chapterIcon: 'file-excel-outline',
    title: 'Import & Export Excel',
    subtitle: 'Gestion groupée et téléchargements',
    color: '#1B5E20',
    steps: [
      {
        icon: 'file-excel-outline',
        title: 'Importation groupée d\'appartements',
        description:
          'Dans la liste des appartements, basculez sur le mode "Import Excel".\n\n1. Téléchargez le modèle d\'importation\n2. Renseignez vos unités (N°, Étage, Locataire, Cotisation…)\n3. Glissez le fichier Excel complété dans l\'application\n\nToutes les unités seront créées instantanément.',
        tip: 'Retrouvez les spécifications exactes des colonnes dans Paramètres → Guide Excel.',
      },
    ],
  },
  {
    id: 'settings',
    chapterIcon: 'cog-outline',
    title: 'Paramètres & Sécurité Cloud',
    subtitle: 'Langues, sauvegarde et quotas',
    color: '#455A64',
    steps: [
      {
        icon: 'translate',
        title: 'Changement de langue',
        description:
          'Allez dans Paramètres → Langue.\n\nSyndikna prend en charge le Français 🇫🇷, l\'English 🇬🇧 et la الدارجة المغربية 🇲🇦 (RTL).\n\nVous pouvez aussi basculer la langue de la documentation via les boutons en haut à droite.',
      },
      {
        icon: 'cloud-check-outline',
        title: 'Sauvegarde & Synchronisation Cloud',
        description:
          'Vos données sont synchronisées en temps réel sur Firebase (Google Cloud).\n\n• Sauvegardes automatisées 24/7\n• Accès multi-appareils (Mobile, Tablette, PC)\n• Mode hors-ligne disponible avec synchronisation automatique au retour de la connexion',
      },
    ],
  },
];

// ─── Moroccan Darija Content ─────────────────────────────────────────────────
const CHAPTERS_MA: Chapter[] = [
  {
    id: 'overview',
    chapterIcon: 'domain',
    title: 'مرحباً بيك فـ Syndikna',
    subtitle: 'فهم التطبيق فـ 2 دقائق',
    color: '#4A3AFF',
    steps: [
      {
        icon: 'domain',
        title: 'أشنو كيدير تطبيق Syndikna ؟',
        description:
          'تطبيق Syndikna هو المساعد الرقمي الاحترافي ديالك لتسيير العمارات والإقامات. كيجضع ليك الإقامات، العمارات، الشقق، الكراية، الخلاص د الشهر والمصاريف فـ بلاصة وحدة مأمنة.',
      },
      {
        icon: 'sitemap-outline',
        title: 'كيفاش منظمين الأملاك فـ التطبيق',
        description:
          'التطبيق منظم فـ 3 ديال المستويات باينين :\n\n🏢 إقامة - مجمع سكني (مثال: إقامة الأمل)\n🏛️ عمارة - بنيان وسط الإقامة\n🚪 شقة / مكتب - المحل السكني ولا التجاري\n\nبدأ ديما بـ إنشاء إقامة، من بعد عمارات، ومن بعد ضيف الشقق.',
        tip: 'تقدر تضيف الشقق مباشرة من الصفحة ديال العمارة المعنية.',
      },
      {
        icon: 'view-dashboard-outline',
        title: 'كيفاش تتنقل فـ المينيو',
        description:
          'قائمة التنقل كتعطيك وصول سريع لـ :\n\n📊 لوحة التحكم - الملخص العام وتنبيهات المتأخرين\n🏢 العقارات - تسيير الإقامات والعمارات والشقق\n💰 المالية - تحليل الخزينة حسب الفترة\n🧾 المصاريف - متابعة مصاريف الصيانة والإصلاحات\n💳 الخلاص - تسجيل الواجبات الشهرية فـ ثواني\n⚙️ الإعدادات - ضبط الحساب واللغة',
      },
    ],
  },
  {
    id: 'first-steps',
    chapterIcon: 'plus-box-multiple-outline',
    title: 'الخطوات الأولى',
    subtitle: 'إضافة أول إقامة وعمارة وشقة',
    color: '#0288D1',
    steps: [
      {
        icon: 'home-city-outline',
        title: 'الخطوة 1 - إضافة إقامة جديدة',
        description:
          'أشي لـ العقارات ← الإقامات، واضغط على زر **+**.\n\nعمر البيانات :\n• اسم الإقامة (مثال: إقامة النخيل)\n• العنوان الكامل\n• عدد العمارات المتوقعة\n• الواجب الشهري د السانديك (اختياري)\n\nواضغط على **صايب الإقامة**.',
        tip: 'مبلغ السانديك المعتمد غايتطبق أوتوماتيكياً فـ الشقق الجديدة اللي غاتضيفها.',
      },
      {
        icon: 'office-building-plus',
        title: 'الخطوة 2 - إضافة عمارة',
        description:
          'فـ صفحة الإقامة ديالك، اضغط على **+ عمارة** (ولا امشي لـ العقارات ← العمارات ← +).\n\nعمر :\n• اسم العمارة (مثال: عمارة A)\n• عدد الطوابق (مثال: 4 طوابق)\n• عدد الشقق\n• واجب السانديك الخاص بالعمارة\n\n⚠️ عدد الطوابق المحدد هو اللي كايحدد الطوابق المتاحة فـ اختيار الشقق.',
        tip: 'تقدر تضيف تصويرة العمارة من زر التعديل.',
      },
      {
        icon: 'door-open',
        title: 'الخطوة 3 - إضافة الشقق والمكاتب',
        description:
          'من داخل صفحة العمارة، اضغط على **+ شقة**.\n\nختار النوع :\n🏠 شقة - سكنية\n🏢 مكتب - تجاري ولا مهني\n\nعمر :\n• رقم الشقة (مثال: شقة 12)\n• الطابق (قائمة قائمة بالطوابق الصحيحة د العمارة)\n• اسم الساكن/الكراي ونمرة التليفون\n• الواجب الشهري (سانديك / كراء)\n• طريقة الدفع : شهرية ولا سنوية',
        tip: 'التطبيق كيبين ليك المتبقي من الكوتا المتاحة فـ حسابك بـ الشريط الأزرق.',
      },
    ],
  },
  {
    id: 'tenants',
    chapterIcon: 'account-group-outline',
    title: 'تسيير الكراية والسكان',
    subtitle: 'متابعة الساكن والتذكير بـ الخلاص',
    color: '#00838F',
    steps: [
      {
        icon: 'card-account-details-outline',
        title: 'معلومات الساكن والعقد',
        description:
          'لكل شقة، سجل :\n• الاسم الكامل د الساكن / الكراي\n• نمرة التليفون\n• تاريخ بداية ونهاية العقد\n• ملف العقد PDF (اختياري)\n\nإذا كانت الشقة خاوية، فعل خيار **خاوية (Vacant)** باش تبان متميزة فـ التقارير.',
        tip: 'الشقق الخاوية مكاتحسبش فـ تأخيرات السداد وكتبان بـ شارة خاصة.',
      },
      {
        icon: 'bell-ring-outline',
        title: 'معرفة المتأخرين فـ السداد',
        description:
          'الشقق اللي معطلين فـ الخلاص كيبانو فـ النظام واضحة.\n\nتقدر تشوفهم كاملين بـ اضغطة واحدة على فيلتر **المتأخرين عن السداد** فـ قائمة الشقق ولا فـ لوحة التحكم.',
      },
      {
        icon: 'whatsapp',
        title: 'إرسال تذكير مباشر بـ الواتساب',
        description:
          'من داخل صفحة الشقة المتأخرة، اضغط على آيقونة **الواتساب**.\n\nغايتجهز ميساج مخصص فيه اسم الساكن، الشهر المعني والمبلغ المضبوط. تأكد واصيفط الميساج فـ ثانية واحدة.',
        tip: 'تقدر تعدل نص التذكير الافتراضي من الإعدادات ← الواتساب.',
      },
    ],
  },
  {
    id: 'payments',
    chapterIcon: 'cash-check',
    title: 'الخلاص والميزانية',
    subtitle: 'تسجيل المقبوضات والتقارير المالية',
    color: '#2E7D32',
    steps: [
      {
        icon: 'cash-check',
        title: 'تسجيل خلاص الواجبات الشهرية',
        description:
          'أمشي لـ **تسيير الخلاص** (آيقونة الخلاص فـ المينيو).\n\n1. ختار العمارة والشهر المعني\n2. علّم على الشقق اللي خلصو\n3. دخل التاريخ، المبلغ وطريقة الدفع (كاش، تحويل بنكي، شيك)\n4. سجل الخلاصات فـ دقة واحدة.',
        tip: 'تقدر تفصل بين الواجب الشهري د السانديك ومبلغ الكراء.',
      },
      {
        icon: 'finance',
        title: 'تحليل الخزينة حسب الفترة',
        description:
          'صفحة المالية كتحسب الخزينة فـ شهر ولا سنة (المدخول، المستحقات، المصاريف، والصافي).\n\nشوف الفصل « المالية » للتفاصيل د الفلاتر، المؤشرات، الرسوم وقائمة المستحقات.',
      },
      {
        icon: 'file-export-outline',
        title: 'إخراج التقارير PDF و Excel',
        description:
          'خرج تقاريرك المالية فـ أي وقت :\n📄 PDF - تقرير رسمي منسق للطباعة فـ اجتماعات السانديك\n📊 Excel - ملف كامل للحسابات والجدولة',
      },
    ],
  },
  {
    id: 'financial',
    chapterIcon: 'chart-timeline-variant',
    title: 'المالية - تحليل الخزينة',
    subtitle: 'نظرة حسب الفترة على المداخيل والمصاريف',
    color: '#1565C0',
    steps: [
      {
        icon: 'chart-box-outline',
        title: 'أشنو كدير صفحة المالية ؟',
        description:
          'المالية كتخدم باش تحلل الخزينة فـ فترة معينة (شهر ولا سنة) : شحال دخل، شحال باقي مستحق، شحال تصرفت، والصافي.\n\nماشي نسخة من لوحة التحكم. اللوحة كتتبع اليومي والتنبيهات ؛ المالية كتجاوب على سؤال « شحال د الفلوس فـ هاد الفترة ».',
      },
      {
        icon: 'calendar-range',
        title: 'فيلتر الفترة والموقع',
        description:
          'سطر واحد فوق كيقود كاع الأرقام :\n• وضع شهر ولا سنة\n• اختيار الشهر (إلا كان الوضع شهر) + السنة\n\nفيلتر الموقع (إقامة ولا عمارة) كيحدد النطاق. بلا فيلتر، كتشوف كاع المحفظة.',
        tip: 'إلا بدلت الفترة ولا الموقع، كاع المؤشرات والرسوم وقائمة المستحقات كتحسب من جديد.',
      },
      {
        icon: 'view-dashboard-variant',
        title: '4 ديال المؤشرات (KPI)',
        description:
          'أربع بطاقات كتلخص الفترة المختارة :\n• المدخول - المبالغ المستلمة\n• المستحق / التأخير - اللي باقي ما تخلصش\n• المصاريف - النفقات المسجلة فـ الفترة\n• الصافي - المدخول ناقص المصاريف\n\nاضغط على المستحق / التأخير باش تفتح تسيير الخلاص مفلتر على المستحقات/التأخيرات د الفترة والموقع.',
      },
      {
        icon: 'chart-bar',
        title: 'أقدمية المستحقات والرسوم',
        description:
          'تقسيم أقدمية الديون :\n• 0-30 يوم\n• 31-60 يوم\n• 60+ يوم\n\nالرسوم البيانية :\n• المدخول مقابل المصاريف (التطور فـ السنة)\n• المصاريف حسب الفئة - كيبان غير إلا كانو بيانات كافية (على الأقل فئتين بمبالغ) ؛ وإلا كيبان فراغ.',
      },
      {
        icon: 'clipboard-list-outline',
        title: 'قائمة المستحقات للمتابعة',
        description:
          'قائمة « المستحقات للمتابعة » كتجمع الوحدات اللي ما تخلصوش فـ الفترة / الموقع.\n\nاضغط على سطر باش تفتح شاشة الخلاص ديال هاد الوحدة.',
        tip: 'ما كاينش واتساب فـ المالية دابا - رجع من صفحة الشقة ولا من تسيير الخلاص.',
      },
    ],
  },
  {
    id: 'expenses',
    chapterIcon: 'receipt-text-outline',
    title: 'المصاريف والإصلاحات',
    subtitle: 'تسجيل مصاريف العمارة والصيانة',
    color: '#D84315',
    steps: [
      {
        icon: 'receipt-text-outline',
        title: 'تسجيل نفقة جديدة',
        description:
          'أمشي لـ المصاريف ← **+**.\n\nعمر :\n• عنوان النفقة (مثال: إصلاح المصعد، ضوء الدروج)\n• المبلغ بـ الدرهم\n• الفئة (صيانة، نظافة، كهرباء، تأمين...)\n• تاريخ الفاتورة\n• تصويرة التوصيل ولا الفاتورة',
        tip: 'المصاريف كتقطع تلقائياً من المداخيل باش تعطيك الصافي الحقيقي د صندوق السانديك.',
      },
    ],
  },
  {
    id: 'import',
    chapterIcon: 'file-excel-outline',
    title: 'إدخال وإخراج البيانات Excel',
    subtitle: 'إضافة عدة شقق دفعة واحدة',
    color: '#1B5E20',
    steps: [
      {
        icon: 'file-excel-outline',
        title: 'إدخال الشقق دفعة واحدة بـ Excel',
        description:
          'فـ قائمة الشقق، حول لـ خيار **Import Excel**.\n\n1. نزل نموذج Excel الجاهز\n2. عمر الشقق ديالك (الرقم، الطابق، الكراي، الواجب الشهري...)\n3. حط الملف فـ التطبيق\n\nكاع الشقق غايتزادوا أوتوماتيكياً فـ ثواني.',
        tip: 'تأكد من عناوين الأعمدة فـ الإعدادات ← دليل Excel.',
      },
    ],
  },
  {
    id: 'settings',
    chapterIcon: 'cog-outline',
    title: 'الإعدادات وحفظ البيانات',
    subtitle: 'تغيير اللغة والحفظ فـ السحابة',
    color: '#455A64',
    steps: [
      {
        icon: 'translate',
        title: 'تغيير لغة التطبيق',
        description:
          'أمشي لـ الإعدادات ← اللغة.\n\nتطبيق Syndikna كيدعم الفرنسية 🇫🇷 والإنجليزية 🇬🇧 والدارجة المغربية 🇲🇦 بـ اتجاه قراءة مناسب.\n\nتقدر تبدل لغة هذا الدليل من الأزرار الفوقانية.',
      },
      {
        icon: 'cloud-check-outline',
        title: 'الحفظ والتزامن فـ السحابة',
        description:
          'بياناتك كاملة محفوظة ومؤمنة فـ Firebase (Google Cloud).\n\n• حفظ أوتوماتيكي 24/7\n• دخول من أي هاتف، تابليت ولا حاسوب\n• اشتغال بدون إنترنت مع مزامنة فور عودة الاتصال',
      },
    ],
  },
];

// ─── English Content ─────────────────────────────────────────────────────────
const CHAPTERS_EN: Chapter[] = [
  {
    id: 'overview',
    chapterIcon: 'domain',
    title: 'Welcome to Syndikna',
    subtitle: 'Understand the app in 2 minutes',
    color: '#4A3AFF',
    steps: [
      {
        icon: 'domain',
        title: 'What is Syndikna for?',
        description:
          'Syndikna is your professional tool for managing condominiums and rental properties. It centralizes residences, buildings, apartments, tenants, payments, and expenses in one secure place.',
      },
      {
        icon: 'sitemap-outline',
        title: 'How your properties are organized',
        description:
          'The app uses 3 clear levels:\n\n🏢 Residence - Property complex (e.g. Résidence Al Amal)\n🏛️ Building - Building within the residence\n🚪 Apartment / Office - Rental unit in the building\n\nAlways start by creating a Residence, then Buildings, then Apartments.',
        tip: 'You can add apartments directly from each building\'s detail screen.',
      },
      {
        icon: 'view-dashboard-outline',
        title: 'Finding your way around',
        description:
          'The navigation bar gives quick access to:\n\n📊 Dashboard - Overview and late-payment alerts\n🏢 Properties - Residences, buildings, and apartments\n💰 Financial - Period cash analysis and recovery\n🧾 Expenses - Condo charge tracking\n💳 Payments - Fast monthly payment entry\n⚙️ Settings - Preferences and account',
      },
    ],
  },
  {
    id: 'first-steps',
    chapterIcon: 'plus-box-multiple-outline',
    title: 'First steps',
    subtitle: 'Create your first residences and buildings',
    color: '#0288D1',
    steps: [
      {
        icon: 'home-city-outline',
        title: 'Step 1 - Create a Residence',
        description:
          'Go to Properties → Residences, then tap +.\n\nFill in:\n• Residence name\n• Exact address\n• Expected number of buildings\n• Default syndic fee (optional)\n\nTap "Create residence".',
        tip: 'The default syndic fee applies automatically when you create new apartments.',
      },
      {
        icon: 'office-building-plus',
        title: 'Step 2 - Add a Building',
        description:
          'In your residence, tap + Building (or Properties → Buildings → +).\n\nEnter:\n• Building name\n• Number of floors (e.g. 4 for ground + 4 floors)\n• Number of apartments\n• Building-specific syndic fee\n\n⚠️ The floor count controls the floor choices when creating apartments.',
        tip: 'You can attach a building photo from the edit button.',
      },
      {
        icon: 'door-open',
        title: 'Step 3 - Add Apartments & Offices',
        description:
          'From a building detail screen, tap + Apartment.\n\nChoose the type:\n🏠 Apartment - residential unit\n🏢 Office - professional unit\n\nEnter:\n• Unit number (e.g. Apt 12, Office 3)\n• Floor (dropdown matched to the building)\n• Tenant name and contact\n• Amounts (Syndic fees and/or Rent)\n• Payment frequency (Monthly or Yearly)',
        tip: 'The form shows your remaining quota in real time via a status banner.',
      },
    ],
  },
  {
    id: 'tenants',
    chapterIcon: 'account-group-outline',
    title: 'Tenants & Contracts',
    subtitle: 'Occupant tracking and follow-ups',
    color: '#00838F',
    steps: [
      {
        icon: 'card-account-details-outline',
        title: 'Tenant profile & contract',
        description:
          'For each unit, record:\n• Full tenant name\n• Phone and contact\n• Contract start and end dates\n• Proof or contract as PDF\n\nIf the unit is empty, check "Vacant". It will be clearly marked in your lists.',
        tip: 'Vacant apartments are excluded from late calculations and show a specific badge.',
      },
      {
        icon: 'bell-ring-outline',
        title: 'Tracking late payers',
        description:
          'Apartments with overdue payments are highlighted in the system.\n\nFilter them in one tap with the "Late" button on the apartment list and on the Dashboard.',
      },
      {
        icon: 'whatsapp',
        title: 'Direct WhatsApp reminder',
        description:
          'From a late apartment\'s detail screen, tap the WhatsApp icon.\n\nA personalized message is generated with the tenant name, unpaid month, and exact amount due. Confirm and send instantly.',
        tip: 'Customize the default reminder text in Settings → WhatsApp.',
      },
    ],
  },
  {
    id: 'payments',
    chapterIcon: 'cash-check',
    title: 'Payments & Collection',
    subtitle: 'Recording receipts and reports',
    color: '#2E7D32',
    steps: [
      {
        icon: 'cash-check',
        title: 'Enter monthly payments',
        description:
          'Go to Payment Management (payment icon in the nav bar).\n\n1. Select the building and month\n2. Check units that paid their dues\n3. Enter date, amount, and method (Cash, Transfer, Check)\n4. Save payments in one go.',
        tip: 'You can also record Rent and Syndic fees separately.',
      },
      {
        icon: 'finance',
        title: 'Period cash analysis',
        description:
          'The Financial screen analyzes cash over a month or year (collected, outstanding, expenses, net).\n\nSee the « Financial » chapter for filters, KPIs, charts, and the unpaid list.',
      },
      {
        icon: 'file-export-outline',
        title: 'PDF reports & Excel exports',
        description:
          'Generate financial reports anytime:\n📄 PDF - Formatted report for condo meetings\n📊 Excel - Full file for your accounting',
      },
    ],
  },
  {
    id: 'financial',
    chapterIcon: 'chart-timeline-variant',
    title: 'Financial - Cash analysis',
    subtitle: 'Period view of collections and expenses',
    color: '#1565C0',
    steps: [
      {
        icon: 'chart-box-outline',
        title: 'What is the Financial screen for?',
        description:
          'Financial analyzes cash over a chosen period (month or year): how much was collected, what is still owed, what was spent, and the net.\n\nIt is not a clone of the Dashboard. The Dashboard covers daily ops and alerts; Financial answers “cash position for this period”.',
      },
      {
        icon: 'calendar-range',
        title: 'Period & site filters',
        description:
          'One row at the top drives every number:\n• Month or Year mode\n• Month (if month mode) + year\n\nThe site filter (residence or building) scopes the analysis. With no filter, the view covers your whole portfolio.',
        tip: 'Changing period or site recalculates KPIs, charts, and the unpaid list together.',
      },
      {
        icon: 'view-dashboard-variant',
        title: 'The 4 KPIs',
        description:
          'Four cards summarize the filtered period:\n• Collected - amounts received\n• Outstanding / Late - amounts still due\n• Expenses - charges recorded in the period\n• Net - collected minus expenses\n\nTap Outstanding / Late to open Payment Management filtered to unpaid/late for that period and site.',
      },
      {
        icon: 'chart-bar',
        title: 'Aging & charts',
        description:
          'Receivables aging buckets:\n• 0-30 days\n• 31-60 days\n• 60+ days\n\nCharts:\n• Collected vs expenses (year trend)\n• Expenses by category - shown only when there is enough data (≥ 2 categories with amounts); otherwise an empty state.',
      },
      {
        icon: 'clipboard-list-outline',
        title: 'Unpaid chase list',
        description:
          'The « Unpaid to chase » list groups units still unpaid for the period / site.\n\nTap a row to open that unit\'s payment screen.',
        tip: 'No WhatsApp on Financial for now - chase from the apartment sheet or Payment Management.',
      },
    ],
  },
  {
    id: 'expenses',
    chapterIcon: 'receipt-text-outline',
    title: 'Expenses & Charges',
    subtitle: 'Condo expense accounting',
    color: '#D84315',
    steps: [
      {
        icon: 'receipt-text-outline',
        title: 'Record an expense',
        description:
          'Go to Expenses → +.\n\nFill in:\n• Title (e.g. Elevator maintenance, Stair lighting)\n• Amount\n• Category (Maintenance, Electricity, Insurance…)\n• Invoice date\n• Photo of the receipt or PDF invoice',
        tip: 'Each expense is deducted from receipts when computing the syndic\'s real balance.',
      },
    ],
  },
  {
    id: 'import',
    chapterIcon: 'file-excel-outline',
    title: 'Excel Import & Export',
    subtitle: 'Bulk management and downloads',
    color: '#1B5E20',
    steps: [
      {
        icon: 'file-excel-outline',
        title: 'Bulk apartment import',
        description:
          'On the apartment list, switch to "Import Excel" mode.\n\n1. Download the import template\n2. Fill your units (No., Floor, Tenant, Fee…)\n3. Drop the completed Excel file into the app\n\nAll units are created instantly.',
        tip: 'Exact column specs are in Settings → Excel Guide.',
      },
    ],
  },
  {
    id: 'settings',
    chapterIcon: 'cog-outline',
    title: 'Settings & Cloud Security',
    subtitle: 'Languages, backup, and quotas',
    color: '#455A64',
    steps: [
      {
        icon: 'translate',
        title: 'Change language',
        description:
          'Go to Settings → Language.\n\nSyndikna supports French 🇫🇷, English 🇬🇧, and Moroccan Darija 🇲🇦 (RTL).\n\nYou can also switch this guide\'s language with the buttons at the top right.',
      },
      {
        icon: 'cloud-check-outline',
        title: 'Cloud backup & sync',
        description:
          'Your data syncs in real time on Firebase (Google Cloud).\n\n• Automated 24/7 backups\n• Multi-device access (phone, tablet, PC)\n• Offline mode with automatic sync when connectivity returns',
      },
    ],
  },
];

// ─── Step Card Component ──────────────────────────────────────────────────────
const StepCard: React.FC<{ step: Step; color: string; index: number; isRtl: boolean }> = ({ step, color, index, isRtl }) => {
  const [open, setOpen] = useState(false);

  const renderText = (text: string) => {
    return text.split('\n').map((line, i) => (
      <Text
        key={i}
        style={[
          styles.stepDesc,
          isRtl && styles.textRtl,
          i > 0 && line === '' && { height: 6 },
        ]}
      >
        {line}
      </Text>
    ));
  };

  return (
    <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.85}>
      <Surface style={[styles.stepCard, open && { borderLeftColor: color, borderLeftWidth: 3 }]} elevation={1}>
        <View style={[styles.stepHeader, isRtl && styles.rowReverse]}>
          <View style={[styles.stepNumber, { backgroundColor: color }]}>
            <Text style={styles.stepNumText}>{index + 1}</Text>
          </View>
          <View style={[styles.stepIconWrap, { backgroundColor: color + '15' }]}>
            <MaterialCommunityIcons name={step.icon} size={18} color={color} />
          </View>
          <Text style={[styles.stepTitle, isRtl && styles.textRtl]} numberOfLines={open ? undefined : 1}>
            {step.title}
          </Text>
          <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={18} color="#BBB" />
        </View>
        {open && (
          <View style={styles.stepBody}>
            {renderText(step.description)}
            {step.tip && (
              <View style={[styles.tipBox, { backgroundColor: color + '12', borderLeftColor: color }, isRtl && styles.rowReverse]}>
                <MaterialCommunityIcons name="information-outline" size={16} color={color} />
                <Text style={[styles.tipText, { color }, isRtl && styles.textRtl]}>{step.tip}</Text>
              </View>
            )}
          </View>
        )}
      </Surface>
    </TouchableOpacity>
  );
};

// ─── Chapter Card Component ───────────────────────────────────────────────────
const ChapterCard: React.FC<{ chapter: Chapter; defaultOpen?: boolean; isRtl: boolean }> = ({ chapter, defaultOpen = false, isRtl }) => {
  const [expanded, setExpanded] = useState(defaultOpen);

  return (
    <View style={styles.chapterWrapper}>
      <TouchableOpacity onPress={() => setExpanded(!expanded)} activeOpacity={0.82}>
        <View style={[styles.chapterHeader, { backgroundColor: chapter.color }, isRtl && styles.rowReverse]}>
          <View style={styles.chapterIconWrap}>
            <MaterialCommunityIcons name={chapter.chapterIcon} size={20} color="white" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.chapterTitle, isRtl && styles.textRtl]}>{chapter.title}</Text>
            <Text style={[styles.chapterSubtitle, isRtl && styles.textRtl]}>{chapter.subtitle}</Text>
          </View>
          <View style={styles.chapterBadge}>
            <Text style={styles.chapterBadgeText}>{chapter.steps.length}</Text>
          </View>
          <MaterialCommunityIcons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={20}
            color="rgba(255,255,255,0.8)"
          />
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.chapterBody}>
          {chapter.steps.map((step, i) => (
            <StepCard key={i} step={step} color={chapter.color} index={i} isRtl={isRtl} />
          ))}
        </View>
      )}
    </View>
  );
};

// ─── Main Screen Component ────────────────────────────────────────────────────
export const DocumentationScreen = ({ navigation }: any) => {
  const { isMobile } = useResponsive();
  const { language, changeLanguage } = useLanguage();
  const { setAppLanguage } = useData();
  const { user } = useAuth();

  const [docLang, setDocLang] = useState<LangCode>(() =>
    language === 'ma' ? 'ma' : language === 'en' ? 'en' : 'fr'
  );

  // Sync docLang if active app language changes externally
  React.useEffect(() => {
    if (language === 'ma' || language === 'fr' || language === 'en') {
      setDocLang(language as LangCode);
    }
  }, [language]);

  const handleLangToggle = async (code: LangCode) => {
    setDocLang(code);
    await changeLanguage(code, user?.uid);
    await setAppLanguage(code);
  };

  const isRtl = docLang === 'ma';
  const chapters = docLang === 'ma' ? CHAPTERS_MA : docLang === 'en' ? CHAPTERS_EN : CHAPTERS_FR;

  const headerTitle =
    docLang === 'ma' ? 'دليل الاستعمال' : docLang === 'en' ? 'User guide' : "Guide d'utilisation";
  const heroTitle =
    docLang === 'ma'
      ? 'كيفاش تستعمل تطبيق Syndikna ؟'
      : docLang === 'en'
        ? 'How do I use Syndikna?'
        : 'Comment utiliser Syndikna ?';
  const heroDesc =
    docLang === 'ma'
      ? 'هذا الدليل كايشرح ليك خطوة بـ خطوة كيفاش تسير الإقامات ديالك بـ سهولة.'
      : docLang === 'en'
        ? 'This guide walks you through managing your condominiums and properties step by step.'
        : 'Ce guide vous explique pas à pas comment gérer vos copropriétés et biens immobiliers.';
  const quickTitle =
    docLang === 'ma' ? 'جديد فـ Syndikna ؟' : docLang === 'en' ? 'New to Syndikna?' : 'Nouveau sur Syndikna ?';
  const quickDesc =
    docLang === 'ma'
      ? 'بدأ بـ "الخطوات الأولى" - غاتصايب أول إقامة وعمارة فـ أقل من 5 دقائق !'
      : docLang === 'en'
        ? 'Start with "First steps" - your first residence can be set up in under 5 minutes.'
        : 'Commencez par "Premiers pas" - vous aurez votre première résidence configurée en moins de 5 minutes !';
  const footerText =
    docLang === 'ma'
      ? 'Syndikna - تسيير العقارات الذكي والمغربي'
      : docLang === 'en'
        ? 'Syndikna - Smart property management'
        : 'Syndikna - Gestion immobilière intelligente';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F5F7FA' }} edges={['bottom', 'left', 'right']}>
      <ScreenHeader
        title={headerTitle}
        onBack={() => navigation?.goBack()}
        right={
          <View style={styles.headerRightContainer}>
            {/* FR / EN / MA Language Switcher Pill */}
            <View style={styles.langPill}>
              <TouchableOpacity
                onPress={() => handleLangToggle('fr')}
                style={[styles.langBtn, docLang === 'fr' && styles.langBtnActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.langText, docLang === 'fr' && styles.langTextActive]}>🇫🇷 FR</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleLangToggle('en')}
                style={[styles.langBtn, docLang === 'en' && styles.langBtnActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.langText, docLang === 'en' && styles.langTextActive]}>🇬🇧 EN</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleLangToggle('ma')}
                style={[styles.langBtn, docLang === 'ma' && styles.langBtnActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.langText, docLang === 'ma' && styles.langTextActive]}>🇲🇦 MA</Text>
              </TouchableOpacity>
            </View>

            {/* Mobile Icon Menu Button (matching all other navbar headers) */}
            {isMobile && (
              <HeaderActionsMenu includeLanguage={false} />
            )}
          </View>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.container}>
        {/* Hero Section */}
        <View style={styles.hero}>
          <View style={styles.heroIconBox}>
            <MaterialCommunityIcons name="book-open-page-variant-outline" size={32} color={Colors.primary} />
          </View>
          <Text style={[styles.heroTitle, isRtl && styles.textRtl]}>
            {heroTitle}
          </Text>
          <Text style={[styles.heroDesc, isRtl && styles.textRtl]}>
            {heroDesc}
          </Text>
        </View>

        {/* Quick Start Banner */}
        <Surface style={[styles.quickBanner, isRtl && styles.rowReverse]} elevation={2}>
          <MaterialCommunityIcons name="compass-outline" size={26} color="#4A3AFF" />
          <View style={{ flex: 1 }}>
            <Text style={[styles.quickBannerTitle, isRtl && styles.textRtl]}>
              {quickTitle}
            </Text>
            <Text style={[styles.quickBannerDesc, isRtl && styles.textRtl]}>
              {quickDesc}
            </Text>
          </View>
        </Surface>

        {/* Chapters List */}
        {chapters.map((ch, i) => (
          <ChapterCard key={ch.id} chapter={ch} defaultOpen={i === 0} isRtl={isRtl} />
        ))}

        {/* Footer */}
        <View style={styles.footer}>
          <MaterialCommunityIcons name="shield-check-outline" size={18} color={Colors.primary} />
          <Text style={styles.footerText}>
            {footerText}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 40,
    maxWidth: Platform.OS === 'web' ? 840 : undefined,
    alignSelf: Platform.OS === 'web' ? 'center' : undefined,
    width: '100%',
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langPill: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: 20,
    padding: 2,
    alignItems: 'center',
  },
  langBtn: {
    paddingVertical: 4,
    paddingHorizontal: 7,
    borderRadius: 16,
  },
  langBtnActive: {
    backgroundColor: 'white',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
  },
  langText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
  },
  langTextActive: {
    color: Colors.primary,
    fontWeight: 'bold',
  },
  hero: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  heroIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  heroTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#1A1A1A',
    textAlign: 'center',
    marginBottom: 6,
  },
  heroDesc: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  quickBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EDE7FF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  quickBannerTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4A3AFF',
    marginBottom: 2,
  },
  quickBannerDesc: {
    fontSize: 12,
    color: '#5C5C8A',
    lineHeight: 17,
  },
  chapterWrapper: {
    marginBottom: 12,
    borderRadius: 14,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 5,
  },
  chapterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    gap: 12,
  },
  chapterIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: 'white',
  },
  chapterSubtitle: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 1,
  },
  chapterBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterBadgeText: {
    fontSize: 11,
    color: 'white',
    fontWeight: 'bold',
  },
  chapterBody: {
    backgroundColor: 'white',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  stepCard: {
    borderRadius: 10,
    backgroundColor: '#FAFAFA',
    overflow: 'hidden',
    borderLeftWidth: 0,
    borderLeftColor: 'transparent',
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
  },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 11,
    color: 'white',
    fontWeight: 'bold',
  },
  stepIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  stepBody: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    gap: 2,
  },
  stepDesc: {
    fontSize: 13,
    color: '#555',
    lineHeight: 20,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 8,
    padding: 9,
    borderRadius: 8,
    borderLeftWidth: 3,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontStyle: 'italic',
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  textRtl: {
    textAlign: 'right',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 20,
    marginTop: 4,
  },
  footerText: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '600',
  },
});
