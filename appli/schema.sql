-- ============================================================
-- schema.sql de Polaris. À lancer dans Supabase → SQL Editor. Peut être relancé sans risque.
-- commun.sql doit déjà avoir été lancé (c'est le cas avec tes autres applis).
-- ============================================================

create table if not exists polaris_parametres (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  valeurs jsonb not null default '{}'::jsonb,
  maj_le timestamptz default now()
);

-- Compétences : une ligne par compétence, avec son état et ses liens (prerequis = codes)
create table if not exists polaris_competences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  code text not null,
  domaine text not null,
  nom text not null,
  description text not null default '',
  prerequis jsonb not null default '[]'::jsonb,
  etat text not null default 'non' check (etat in ('non', 'cours', 'acquise')),
  preuve jsonb,
  visible boolean not null default false,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (user_id, code)
);

create table if not exists polaris_projets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  code text,
  nom text not null check (length(nom) between 1 and 200),
  description text not null default '',
  niveau int not null default 1,
  duree text not null default '',
  prerequis jsonb not null default '[]'::jsonb,
  debloque jsonb not null default '[]'::jsonb,
  etapes jsonb not null default '[]'::jsonb,
  guide boolean not null default false,
  statut text not null default 'idee' check (statut in ('idee', 'en_cours', 'pause', 'termine')),
  github text not null default '',
  site text not null default '',
  visible boolean not null default false,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (user_id, code)
);

-- Une capture par projet (petite image réduite par l'appli). id = id du projet.
create table if not exists polaris_images (
  id uuid primary key references polaris_projets on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  donnees text not null check (donnees like 'data:image/%' and length(donnees) < 600000),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

create table if not exists polaris_certifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  ressource text,
  nom text not null check (length(nom) between 1 and 200),
  organisme text not null default '',
  statut text not null default 'prevue' check (statut in ('prevue', 'en_cours', 'obtenue')),
  progression int not null default 0 check (progression between 0 and 100),
  date date,
  lien text not null default '',
  competences jsonb not null default '[]'::jsonb,
  notes text not null default '',
  visible boolean not null default false,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

-- Catalogue : certifications gratuites et cours (rempli par l'import)
create table if not exists polaris_ressources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  code text not null,
  type text not null check (type in ('certification', 'cours')),
  nom text not null,
  organisme text not null default '',
  url text not null default '',
  competences jsonb not null default '[]'::jsonb,
  info text not null default '',
  verifie_le date,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (user_id, code)
);

create table if not exists polaris_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null default current_date,
  titre text not null default '',
  texte text not null check (length(texte) between 1 and 50000),
  liens jsonb not null default '[]'::jsonb,
  visible boolean not null default false,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

-- Sécurité : chacun ne voit que ses propres lignes
do $$
declare t text;
begin
  foreach t in array array['polaris_parametres', 'polaris_competences', 'polaris_projets', 'polaris_images',
                           'polaris_certifications', 'polaris_ressources', 'polaris_notes'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "mes_lignes" on %I', t);
    execute format('create policy "mes_lignes" on %I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;

-- ===== Vitrine : accès sans compte, uniquement aux éléments marqués « Visible » =====
create or replace function polaris_vitrine()
returns jsonb
language sql stable security definer set search_path = public as $$
  with moi as (
    select user_id, valeurs from polaris_parametres
    where valeurs -> 'vitrine' ->> 'active' = 'true'
    order by maj_le desc limit 1
  )
  select jsonb_build_object(
    'presentation', jsonb_build_object(
      'nom', valeurs -> 'vitrine' ->> 'nom',
      'intro', valeurs -> 'vitrine' ->> 'intro',
      'github', valeurs -> 'vitrine' ->> 'github',
      'linkedin', valeurs -> 'vitrine' ->> 'linkedin',
      'email', valeurs -> 'vitrine' ->> 'email'),
    'domaines', coalesce(valeurs -> 'domaines', '[]'::jsonb),
    'competences', coalesce((
      select jsonb_agg(jsonb_build_object('code', code, 'nom', nom, 'domaine', domaine, 'prerequis', prerequis, 'etat', etat) order by code)
      from polaris_competences c where c.user_id = moi.user_id and c.visible), '[]'::jsonb),
    'projets', coalesce((
      select jsonb_agg(jsonb_build_object('nom', p.nom, 'description', p.description, 'statut', p.statut,
               'github', p.github, 'site', p.site, 'image', i.donnees) order by p.maj_le desc)
      from polaris_projets p left join polaris_images i on i.id = p.id and i.user_id = p.user_id
      where p.user_id = moi.user_id and p.visible), '[]'::jsonb),
    'certifications', coalesce((
      select jsonb_agg(jsonb_build_object('nom', nom, 'organisme', organisme, 'statut', statut, 'date', date, 'lien', lien) order by date desc nulls last)
      from polaris_certifications k where k.user_id = moi.user_id and k.visible), '[]'::jsonb),
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object('date', date, 'titre', titre, 'texte', texte) order by date desc)
      from polaris_notes n where n.user_id = moi.user_id and n.visible), '[]'::jsonb)
  ) from moi;
$$;
revoke execute on function polaris_vitrine() from public;
grant execute on function polaris_vitrine() to anon, authenticated;
