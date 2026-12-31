import * as v from 'valibot';
import type { SeriesDayView } from '../../../../contract/views';
import type { SeriesDay } from '../../Application/SeriesShifts';
import { PostKey } from '../../Domain/PostKey';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { anyPostKey, day, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const SERIES_DAYS_MAX = 10_000;

export const seriesDays = () =>
    list(object({ key: anyPostKey(), day: v.nullable(day()), covers: v.nullable(day()), from: v.nullable(day()) }), SERIES_DAYS_MAX);

const optionalDay = (value: string | null) => (value === null ? null : DayParameter.of(value));

export const seriesDaysOf = (days: readonly SeriesDayView[] | undefined): { days?: SeriesDay[] } =>
    days === undefined
        ? {}
        : {
              days: days.map((entry) => ({
                  key: PostKey.parse(entry.key),
                  day: optionalDay(entry.day),
                  covers: optionalDay(entry.covers),
                  from: optionalDay(entry.from),
              })),
          };
