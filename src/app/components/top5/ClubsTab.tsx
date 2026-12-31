import { CATEGORIES, type CategoryData } from './top5Data';
import { CategoryView } from './CategoryView';

// Clubs tab of the home page: the top 5 clubs across the five leagues.
export function ClubsTab({ data }: { data: CategoryData }) {
  return <CategoryView category={CATEGORIES.clubs} data={data} />;
}
