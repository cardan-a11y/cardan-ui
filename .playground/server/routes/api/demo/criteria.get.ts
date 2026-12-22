import { wcagPrinciples } from '../../../../data/wcag';

const criteria = wcagPrinciples.flatMap((principle) =>
  principle.guidelines.flatMap((guideline) => guideline.criteria),
);

// The WCAG success criteria, paged, with `filter[level]`
export default defineEventHandler(async (event) => {
  await new Promise((resolve) => setTimeout(resolve, 400));
  const level = demoFilter(event, 'level');
  return demoPage(
    event,
    criteria
      .filter((criterion) => !level || criterion.level?.toLowerCase() === level)
      .map(({ number, name, level }) => ({ number, name, level })),
  );
});
