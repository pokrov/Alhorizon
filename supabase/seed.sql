-- Development only. Do not run automatically in production.
insert into public.courses(slug,title,description,level,audience,duration,format,published) values
('decouvrir-intelligence-artificielle','Découvrir l’intelligence artificielle','Découvrir les outils et les usages essentiels.','Débutant','Tous publics','3 heures','Présentiel',true),
('ia-administration-publique','IA et administration publique','Usages pratiques et responsables pour l’administration.','Débutant à intermédiaire','Agents et cadres publics','12 heures','Présentiel',true),
('ia-productivite-professionnelle','IA et productivité professionnelle','Outils pour les documents, tableaux et présentations.','Débutant à intermédiaire','Salariés et managers','12 heures','Présentiel',true),
('ia-entrepreneurs','IA pour entrepreneurs','Explorer le marketing, la recherche et la productivité.','Débutant à intermédiaire','Entrepreneurs','12 heures','Présentiel',true),
('ia-etudiants','IA pour étudiants','Apprendre et rechercher avec esprit critique.','Débutant','Étudiants','6 heures','Présentiel',true),
('ia-au-quotidien','IA au quotidien','Utiliser l’IA dans les projets et l’organisation personnelle.','Débutant','Particuliers','6 heures','Présentiel',true),
('formation-sur-mesure','Formation sur mesure','Parcours adaptés aux organisations.','Tous niveaux','Entreprises et institutions','Sur mesure','À définir',true)
on conflict(slug) do nothing;
