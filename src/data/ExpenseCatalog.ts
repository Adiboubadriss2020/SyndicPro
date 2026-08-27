export interface CatalogItem {
    id: string;
    label: string;
    category: string;
}

export const EXPENSE_CATALOG: CatalogItem[] = [
    // 1. Charges d'Entretien et de Maintenance
    { id: 'm-1', label: 'Frais de nettoyage des parties communes', category: 'Entretien et Maintenance' },
    { id: 'm-2', label: 'Entretien des espaces verts et jardinage', category: 'Entretien et Maintenance' },
    { id: 'm-3', label: 'Entretien de la piscine', category: 'Entretien et Maintenance' },
    { id: 'm-4', label: 'Nettoyage et entretien des parkings', category: 'Entretien et Maintenance' },
    { id: 'm-5', label: 'Entretien des canalisations et évacuations', category: 'Entretien et Maintenance' },
    { id: 'm-6', label: 'Dératisation et désinsectisation', category: 'Entretien et Maintenance' },
    { id: 'm-7', label: 'Ramonage des cheminées', category: 'Entretien et Maintenance' },
    { id: 'm-8', label: 'Entretien du système de chauffage collectif', category: 'Entretien et Maintenance' },
    { id: 'm-9', label: 'Maintenance de la climatisation collective', category: 'Entretien et Maintenance' },
    { id: 'm-10', label: 'Entretien des gouttières et toitures', category: 'Entretien et Maintenance' },
    { id: 'm-11', label: 'Peinture et ravalement des façades', category: 'Entretien et Maintenance' },
    { id: 'm-12', label: 'Réparations diverses des parties communes', category: 'Entretien et Maintenance' },

    // 2. Charges Techniques et Équipements
    { id: 't-1', label: 'Entretien et maintenance des ascenseurs', category: 'Techniques et Équipements' },
    { id: 't-2', label: 'Contrôle technique des ascenseurs', category: 'Techniques et Équipements' },
    { id: 't-3', label: 'Entretien du système électrique commun', category: 'Techniques et Équipements' },
    { id: 't-4', label: 'Maintenance du système de plomberie', category: 'Techniques et Équipements' },
    { id: 't-5', label: 'Entretien des portes automatiques et portails', category: 'Techniques et Équipements' },
    { id: 't-6', label: 'Maintenance de l\'interphone et vidéophone', category: 'Techniques et Équipements' },
    { id: 't-7', label: 'Entretien du système de vidéosurveillance (CCTV)', category: 'Techniques et Équipements' },
    { id: 't-8', label: 'Maintenance des alarmes incendie', category: 'Techniques et Équipements' },
    { id: 't-9', label: 'Contrôle des extincteurs', category: 'Techniques et Équipements' },
    { id: 't-10', label: 'Entretien de la station de pompage', category: 'Techniques et Équipements' },
    { id: 't-11', label: 'Maintenance du groupe électrogène', category: 'Techniques et Équipements' },
    { id: 't-12', label: 'Entretien du système d\'arrosage automatique', category: 'Techniques et Équipements' },

    // 3. Charges de Personnel
    { id: 'p-1', label: 'Salaire du gardien / concierge', category: 'Personnel' },
    { id: 'p-2', label: 'Salaire du personnel de nettoyage', category: 'Personnel' },
    { id: 'p-3', label: 'Salaire des agents de sécurité', category: 'Personnel' },
    { id: 'p-4', label: 'Salaire du jardinier', category: 'Personnel' },
    { id: 'p-5', label: 'Salaire du technicien de maintenance', category: 'Personnel' },
    { id: 'p-6', label: 'Salaire du syndic / gestionnaire', category: 'Personnel' },
    { id: 'p-7', label: 'Charges sociales du personnel', category: 'Personnel' },
    { id: 'p-8', label: 'Primes et indemnités du personnel', category: 'Personnel' },
    { id: 'p-9', label: 'Uniformes et équipements du personnel', category: 'Personnel' },

    // 4. Charges d'Énergie et Fluides
    { id: 'e-1', label: 'Électricité des parties communes', category: 'Énergie et Fluides' },
    { id: 'e-2', label: 'Éclairage des halls et couloirs', category: 'Énergie et Fluides' },
    { id: 'e-3', label: 'Éclairage extérieur et parking', category: 'Énergie et Fluides' },
    { id: 'e-4', label: 'Eau des parties communes', category: 'Énergie et Fluides' },
    { id: 'e-5', label: 'Eau pour arrosage des espaces verts', category: 'Énergie et Fluides' },
    { id: 'e-6', label: 'Eau de la piscine', category: 'Énergie et Fluides' },
    { id: 'e-7', label: 'Chauffage collectif', category: 'Énergie et Fluides' },
    { id: 'e-8', label: 'Gaz des parties communes', category: 'Énergie et Fluides' },

    // 5. Charges de Sécurité
    { id: 's-1', label: 'Gardiennage et surveillance', category: 'Sécurité' },
    { id: 's-2', label: 'Agents de sécurité (jour/nuit)', category: 'Sécurité' },
    { id: 's-3', label: 'Système de vidéosurveillance', category: 'Sécurité' },
    { id: 's-4', label: 'Contrôle d\'accès électronique', category: 'Sécurité' },
    { id: 's-5', label: 'Badge et clés de sécurité', category: 'Sécurité' },
    { id: 's-6', label: 'Alarme et système anti-intrusion', category: 'Sécurité' },
    { id: 's-7', label: 'Éclairage de sécurité', category: 'Sécurité' },
    { id: 's-8', label: 'Signalisation d\'urgence', category: 'Sécurité' },

    // 6. Charges Administratives
    { id: 'a-1', label: 'Honoraires du syndic', category: 'Administratives' },
    { id: 'a-2', label: 'Frais de gestion administrative', category: 'Administratives' },
    { id: 'a-3', label: 'Fournitures de bureau', category: 'Administratives' },
    { id: 'a-4', label: 'Timbres et affranchissement', category: 'Administratives' },
    { id: 'a-5', label: 'Téléphone et internet (bureau syndic)', category: 'Administratives' },
    { id: 'a-6', label: 'Logiciels de gestion', category: 'Administratives' },
    { id: 'a-7', label: 'Frais bancaires', category: 'Administratives' },
    { id: 'a-8', label: 'Frais de comptabilité', category: 'Administratives' },
    { id: 'a-9', label: 'Convocation et tenue d\'assemblées générales', category: 'Administratives' },
    { id: 'a-10', label: 'Impression et photocopies', category: 'Administratives' },

    // 7. Assurances
    { id: 'i-1', label: 'Assurance multirisque immeuble', category: 'Assurances' },
    { id: 'i-2', label: 'Assurance responsabilité civile', category: 'Assurances' },
    { id: 'i-3', label: 'Assurance dommages-ouvrage', category: 'Assurances' },
    { id: 'i-4', label: 'Assurance des équipements communs', category: 'Assurances' },
    { id: 'i-5', label: 'Assurance du personnel', category: 'Assurances' },

    // 8. Charges Légales et Fiscales
    { id: 'l-1', label: 'Taxe sur les ordures ménagères', category: 'Légales et Fiscales' },
    { id: 'l-2', label: 'Taxe foncière (parties communes)', category: 'Légales et Fiscales' },
    { id: 'l-3', label: 'Taxe d\'assainissement', category: 'Légales et Fiscales' },
    { id: 'l-4', label: 'Frais d\'avocat et contentieux', category: 'Légales et Fiscales' },
    { id: 'l-5', label: 'Honoraires d\'expert', category: 'Légales et Fiscales' },
    { id: 'l-6', label: 'Frais d\'huissier', category: 'Légales et Fiscales' },
    { id: 'l-7', label: 'Frais de notaire', category: 'Légales et Fiscales' },

    // 9. Services et Commodités
    { id: 'sv-1', label: 'Collecte des ordures ménagères', category: 'Services et Commodités' },
    { id: 'sv-2', label: 'Tri sélectif et recyclage', category: 'Services et Commodités' },
    { id: 'sv-3', label: 'Accès internet WiFi commun', category: 'Services et Commodités' },
    { id: 'sv-4', label: 'Télévision par antenne collective', category: 'Services et Commodités' },
    { id: 'sv-5', label: 'Maintenance de la salle de sport', category: 'Services et Commodités' },
    { id: 'sv-6', label: 'Entretien de la salle des fêtes', category: 'Services et Commodités' },
    { id: 'sv-7', label: 'Entretien des jeux pour enfants', category: 'Services et Commodités' },

    // 10. Fonds et Réserves
    { id: 'f-1', label: 'Fonds de réserve', category: 'Fonds et Réserves' },
    { id: 'f-2', label: 'Fonds de travaux', category: 'Fonds et Réserves' },
    { id: 'f-3', label: 'Provision pour grosses réparations', category: 'Fonds et Réserves' },
    { id: 'f-4', label: 'Fonds d\'urgence', category: 'Fonds et Réserves' },

    // 11. Travaux et Améliorations
    { id: 'tr-1', label: 'Travaux de rénovation', category: 'Travaux et Améliorations' },
    { id: 'tr-2', label: 'Travaux d\'embellissement', category: 'Travaux et Améliorations' },
    { id: 'tr-3', label: 'Mise aux normes de sécurité', category: 'Travaux et Améliorations' },
    { id: 'tr-4', label: 'Accessibilité pour personnes handicapées', category: 'Travaux et Améliorations' },
    { id: 'tr-5', label: 'Isolation thermique et phonique', category: 'Travaux et Améliorations' },
    { id: 'tr-6', label: 'Installation de nouvelles commodités', category: 'Travaux et Améliorations' },
    { id: 'tr-7', label: 'Réparations structurelles', category: 'Travaux et Améliorations' },

    // 12. Charges Spécifiques
    { id: 'sp-1', label: 'Nettoyage de neige en hiver', category: 'Charges Spécifiques' },
    { id: 'sp-2', label: 'Sel et sable pour déneigement', category: 'Charges Spécifiques' },
    { id: 'sp-3', label: 'Décoration de Noël et fêtes', category: 'Charges Spécifiques' },
    { id: 'sp-4', label: 'Événements et activités résidentielles', category: 'Charges Spécifiques' },
    { id: 'sp-5', label: 'Communication et newsletter aux résidents', category: 'Charges Spécifiques' },
    { id: 'sp-6', label: 'Application mobile de gestion', category: 'Charges Spécifiques' },
    { id: 'sp-7', label: 'Contrôle d\'accès parking', category: 'Charges Spécifiques' },
    { id: 'sp-8', label: 'Location d\'équipements temporaires', category: 'Charges Spécifiques' },

    // 13. Contrôles et Diagnostics
    { id: 'd-1', label: 'Diagnostic de performance énergétique (DPE)', category: 'Contrôles et Diagnostics' },
    { id: 'd-2', label: 'Contrôle de l\'installation électrique', category: 'Contrôles et Diagnostics' },
    { id: 'd-3', label: 'Vérification du système de chauffage', category: 'Contrôles et Diagnostics' },
    { id: 'd-4', label: 'Contrôle amiante', category: 'Contrôles et Diagnostics' },
    { id: 'd-5', label: 'Diagnostic plomb', category: 'Contrôles et Diagnostics' },
    { id: 'd-6', label: 'Contrôle termites', category: 'Contrôles et Diagnostics' },
    { id: 'd-7', label: 'Vérification de la conformité gaz', category: 'Contrôles et Diagnostics' },
    { id: 'd-8', label: 'Audit énergétique', category: 'Contrôles et Diagnostics' },

    // 14. Consommables
    { id: 'cs-1', label: 'Produits d\'entretien et nettoyage', category: 'Consommables' },
    { id: 'cs-2', label: 'Ampoules et éclairage', category: 'Consommables' },
    { id: 'cs-3', label: 'Petit matériel de maintenance', category: 'Consommables' },
    { id: 'cs-4', label: 'Sacs poubelles', category: 'Consommables' },
    { id: 'cs-5', label: 'Désinfectants et sanitaires', category: 'Consommables' },

    // 15. Charges Exceptionnelles
    { id: 'ex-1', label: 'Réparations d\'urgence', category: 'Charges Exceptionnelles' },
    { id: 'ex-2', label: 'Dégâts des eaux', category: 'Charges Exceptionnelles' },
    { id: 'ex-3', label: 'Sinistres non couverts par l\'assurance', category: 'Charges Exceptionnelles' },
    { id: 'ex-4', label: 'Travaux imprévus', category: 'Charges Exceptionnelles' },
    { id: 'ex-5', label: 'Frais de justice', category: 'Charges Exceptionnelles' },
];
