import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUpRight, ArrowLeft, Check, Download } from 'lucide-react'
import AppLogo, { type AppId } from '../../components/AppLogo'
import { useAuth } from '../../auth/AuthContext'
import { t } from '../../lib/i18n'
import { downloadInstallation, installationOrigin } from '../../lib/integrationPackages'
import { INTEGRATION_APPS } from '../../lib/integrationCatalog'
import './IntegrationGuidePage.css'

const APPS = {
  powerpoint: {
    name: 'PowerPoint', lead: 'Vos quiz et sondages, directement dans vos diapositives.', image: '/captures/powerpoint-poster.jpg', caption: 'QuizFlow dans PowerPoint',
    steps: ['Ajoutez les compléments QuizFlow avec le guide adapté à votre système.', 'Dans PowerPoint, ouvrez Accueil → QuizFlow et connectez-vous.', 'Associez une activité prête à votre diapositive.'],
    activity: 'Sélectionnez une activité prête dans Mes activités, puis créez son PowerPoint interactif depuis le menu ⋯.',
    docs: 'https://learn.microsoft.com/office/dev/add-ins/testing/create-a-network-shared-folder-catalog-for-task-pane-and-content-add-ins',
  },
  teams: {
    name: 'Microsoft Teams', lead: 'Animez votre réunion et faites participer votre public dans Teams.', image: '/captures/teams-preparation.jpg', caption: 'Préparation Teams dans QuizFlow',
    steps: ['Demandez à votre administrateur d’ajouter QuizFlow à Teams.', 'Ajoutez QuizFlow aux applications de votre réunion et connectez-vous.', 'Choisissez votre activité, puis partagez-la avec la réunion.'],
    activity: 'Sélectionnez une activité prête dans Mes activités, puis choisissez Préparer dans Teams depuis le menu ⋯.',
    docs: 'https://learn.microsoft.com/microsoftteams/platform/concepts/deploy-and-publish/apps-upload',
  },
  meet: {
    name: 'Google Meet', lead: 'Retrouvez QuizFlow dans les activités de votre réunion Google Meet.', image: '/captures/meet.jpg', caption: 'QuizFlow dans Google Meet',
    steps: ['Demandez à votre administrateur l’accès au module Google Meet.', 'Dans votre réunion, ouvrez Activités → QuizFlow et connectez-vous.', 'Choisissez votre activité, puis partagez votre session dans Meet.'],
    activity: 'Sélectionnez une activité prête dans Mes activités, puis choisissez Préparer dans Meet depuis le menu ⋯.',
    docs: 'https://developers.google.com/workspace/meet/add-ons/guides/deploy-add-on',
  },
} as const

const TUTORIALS = {
  powerpoint: [
    ['/tour/apps.webp', 'Choisir une activité', 'Retrouvez vos activités prêtes et sélectionnez celle à présenter.'],
    ['/captures/powerpoint-poster.jpg', 'Associer la diapositive', 'Le cadre QuizFlow relie la présentation à votre activité.'],
    ['/tour/quiz-live.webp', 'Animer en direct', 'Lancez les questions et suivez les réponses de votre public.'],
  ],
  teams: [
    ['/captures/teams-preparation.jpg', 'Préparer la réunion', 'Choisissez votre activité et préparez le lien pour vos participants.'],
    ['/tour/ai-editor.webp', 'Préparer vos interactions', 'Créez et relisez vos questions dans votre espace QuizFlow.'],
    ['/tour/results.webp', 'Retrouver les résultats', 'Consultez vos statistiques après la session et exportez le rapport.'],
  ],
  meet: [
    ['/captures/meet.jpg', 'Présenter dans Meet', 'Partagez votre activité avec les participants de la réunion.'],
    ['/tour/quiz-phone.webp', 'Faire participer chacun', 'Les participants répondent dans leur navigateur ou sur téléphone.'],
    ['/tour/results.webp', 'Prolonger les échanges', 'Appuyez-vous sur les résultats pour préparer la suite.'],
  ],
} as const

export default function IntegrationGuidePage({ app }: { app: AppId }) {
  const { teacher } = useAuth()
  const info = APPS[app]
  const [origin, setOrigin] = useState(window.location.protocol === 'https:' ? window.location.origin : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  useEffect(() => { setError(''); setDone(false) }, [app])
  const prepare = async (e: FormEvent) => {
    e.preventDefault()
    setError(''); setDone(false)
    try { installationOrigin(origin, app) } catch { setError(t('Indiquez une adresse HTTPS valide, sans chemin ni paramètres. Teams et Meet demandent un domaine public sans port.')); return }
    setBusy(true)
    try { await downloadInstallation(app, origin); setDone(true) }
    catch { setError(t('Impossible de préparer les fichiers. Réessayez dans un instant.')) }
    finally { setBusy(false) }
  }
  const activityLink = teacher ? '/dashboard' : '/login'
  return (
    <div className={`integration-guide integration-guide--${app}`}>
      <Link className="integration-guide__back" to={activityLink}><ArrowLeft size={16} />{t('Mes activités')}</Link>
      <nav className="integration-guide__nav" aria-label={t('Intégrations')}>
        {INTEGRATION_APPS.map(id => <Link key={id} className={id === app ? 'is-active' : ''} aria-current={id === app ? 'page' : undefined} to={`${teacher ? '/tools' : '/integrations'}/${id}`}><AppLogo app={id} name={APPS[id].name} size={22} decorative />{APPS[id].name}</Link>)}
      </nav>
      <section className="integration-guide__hero">
        <div className="integration-guide__intro">
          <span className="integration-guide__app-logo"><AppLogo app={app} name={info.name} size={48} decorative /></span>
          <div><span className="integration-guide__eyebrow">{t('QuizFlow et vos outils')}</span><h1>{t('QuizFlow dans {app}', { app: info.name })}</h1><p className="integration-guide__lead">{t(info.lead)}</p></div>
        </div>
        <div className="integration-guide__hero-bottom">
          <div className="integration-guide__actions"><a className="btn btn-primary" href="#installation"><ArrowDown size={17} />{t('Préparer l’installation')}</a><a className="btn btn-outline" href="#integration-walkthrough">{t('Découvrir le parcours')}</a></div>
          <span className="integration-guide__status"><span aria-hidden="true" />{t('Installation privée')}</span>
        </div>
      </section>
      <section id="integration-walkthrough" className="integration-guide__walkthrough">
        <div className="integration-guide__section-head"><div><span className="integration-guide__eyebrow">{t('Un parcours, trois étapes')}</span><h2>{t('De votre activité au direct')}</h2></div><p>{t('Aperçus réels de QuizFlow')}</p></div>
        <div className="integration-guide__cards">{TUTORIALS[app].map(([image,title,line],i) => <article key={title} className="integration-guide__card"><div className="integration-guide__card-image"><span>{String(i+1).padStart(2,'0')}</span><img src={image} alt={t(title)} width={800} height={500} loading="lazy" /></div><div className="integration-guide__card-copy"><h3>{t(title)}</h3><p>{t(line)}</p></div></article>)}</div>
      </section>
      <section className="integration-guide__installation" id="installation">
        <header className="integration-guide__install-head">
          <h2>{t('Installer QuizFlow dans {app}', { app: info.name })}</h2>
          <p>{t('À faire une seule fois. Vous pourrez ensuite lancer vos activités depuis votre outil.')}</p>
        </header>
        <div className="integration-guide__install-layout">
          <ol className="integration-guide__steps">{info.steps.map((step, i) => <li key={step}><span aria-hidden="true">{i + 1}</span><div><h3>{t(['Installer QuizFlow', 'Ouvrir QuizFlow', 'Choisir une activité'][i])}</h3><p>{t(step)}</p></div></li>)}</ol>
          <aside className="integration-guide__install-help">
            <AppLogo app={app} name={info.name} size={30} decorative />
            <h3>{t('Besoin d’aide pour installer ?')}</h3>
            <p>{t('Installation privée : demandez l’accès à votre administrateur.')}</p>
            <a className="btn btn-outline" href={info.docs} target="_blank" rel="noreferrer">{t('Guide {app}', { app: info.name })}<ArrowUpRight size={16} aria-hidden="true" /></a>
            {app === 'powerpoint' && <details className="integration-guide__system-help"><summary>{t('Autres systèmes')}</summary><div className="integration-guide__references"><a href="https://learn.microsoft.com/office/dev/add-ins/testing/sideload-an-office-add-in-on-mac" target="_blank" rel="noreferrer">Mac <ArrowUpRight size={15} /></a><a href="https://learn.microsoft.com/office/dev/add-ins/testing/sideload-office-add-ins-for-testing" target="_blank" rel="noreferrer">PowerPoint Web <ArrowUpRight size={15} /></a></div></details>}
          </aside>
        </div>
        <details key={app} className="integration-guide__setup">
          <summary>{t('Configuration administrateur')}</summary>
          <p>{t('Ces réglages sont réservés à la personne qui installe QuizFlow pour votre organisation. Ils ne sont pas nécessaires pour rejoindre une session.')}</p>
          <p className="integration-guide__package-type">{t(app === 'powerpoint' ? 'Fichiers PowerPoint : deux manifestes dans une archive ZIP.' : app === 'teams' ? 'Fichier Teams : un paquet d’application ZIP.' : 'Fichier Google Meet : une configuration de déploiement JSON.')}</p>
          <form onSubmit={prepare}>
            <label htmlFor={`integration-origin-${app}`}>{t('Adresse HTTPS de QuizFlow')}</label>
            <div><input id={`integration-origin-${app}`} type="url" className="input" required value={origin} placeholder="https://quizflow.votre-domaine.fr" onChange={e => { setOrigin(e.target.value); setDone(false); setError('') }} aria-describedby="integration-package-feedback" /><button className="btn btn-primary" disabled={busy}><Download size={17} />{busy ? t('Chargement…') : t('Télécharger pour {app}', { app: info.name })}</button></div>
            <p id="integration-package-feedback" role={error ? 'alert' : 'status'}>{error || (done ? t('Fichier préparé. Suivez les étapes d’installation ci-dessus.') : '')}</p>
          </form>
        </details>
      </section>
      <section className="integration-guide__tips"><h2>{t('Quelques repères avant de commencer')}</h2><div><p><Check size={17} />{t('Une activité prête dans votre compte QuizFlow.')}</p><p><Check size={17} />{t('Une connexion au serveur pendant la session.')}</p><p><Check size={17} />{t('Un code ou un QR pour rejoindre sur téléphone.')}</p></div></section>
      <aside className="integration-guide__activity">
        <AppLogo app={app} name={info.name} size={28} decorative />
        <div><h2>{t('Votre prochaine activité dans {app}', { app: info.name })}</h2><p>{t(info.activity)}</p>{app === 'powerpoint' && <p className="integration-guide__requirement"><Check size={16} aria-hidden="true" />{t('Le PPTX interactif nécessite le complément QuizFlow installé et une connexion au serveur.')}</p>}</div>
        <Link className="btn btn-outline" to={activityLink}>{t('Choisir une activité')}</Link>
      </aside>
    </div>
  )
}
