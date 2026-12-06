import { Link } from 'react-router-dom'
import ActivitySymbol from '../../components/ActivitySymbol'
import { uiText } from '../../lib/uiText'
import { t } from '../../lib/i18n'

export default function DashboardEmptyState({
  firstActivity,
  onlyArchived,
  searching,
  onChangeFilter,
  onClearSearch,
}: {
  firstActivity: boolean
  onlyArchived: boolean
  searching: boolean
  onChangeFilter: () => void
  onClearSearch: () => void
}) {
  return (
    <section className="card empty dashboard-empty">
      <span className="dashboard-empty-icon"><ActivitySymbol kind={searching ? 'search' : 'empty'} /></span>
      {firstActivity ? (
        <>
          <h2>{t("Vous n’avez pas encore créé d’activité.")}</h2>
          <Link className="btn btn-primary" to="/activities/new?type=QUIZ">{uiText.actions.createQuiz}</Link>
        </>
      ) : searching ? (
        <>
          <h2>{t("Aucune activité ne correspond à votre recherche.")}</h2>
          <button type="button" className="btn btn-outline" onClick={onClearSearch}>{t("Effacer la recherche")}</button>
        </>
      ) : (
        <>
          <h2>{onlyArchived ? t("Toutes vos activités sont archivées.") : t("Aucune activité pour ce filtre.")}</h2>
          <button type="button" className="btn btn-outline" onClick={onChangeFilter}>
            {onlyArchived ? t("Voir les activités archivées") : t("Réinitialiser le filtre")}
          </button>
        </>
      )}
    </section>
  )
}
