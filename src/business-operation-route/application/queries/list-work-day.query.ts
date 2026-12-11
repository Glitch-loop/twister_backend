import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import { WorkDayRepository } from '@/src/business-operation-route/core/interfaces/work-day.repository';
import { WorkDayEntity } from '@/src/business-operation-route/core/entities/work-day.entity';
import { WorkDayDto } from '@/src/business-operation-route/application/dtos/work-day.dto';
import { Mapper } from '@/src/business-operation-route/application/mappers/entity-dto.mapper';

@Injectable()
export class ListWorkDayQuery {
	constructor(
		@Inject(WorkDayRepository) private readonly workDayRepository: WorkDayRepository,
		private readonly mapper: Mapper,
	) {}

	async execute(
		limit?: number,
		start_date_work_day_start_range?: Date,
		start_date_work_day_end_range?: Date,
		finish_date_work_day_start_range?: Date,
		finish_date_work_day_end_range?: Date,
		final_pretty_cash_start_range?: number,
		final_pretty_cash_end_range?: number,
		id_route_day?: string[],
		id_user?: string[],
		id_pay_stub?: string[],
		include_null_finish_date_work_day?: boolean,
		include_null_final_pretty_cash?: boolean,
		nextCreatedAt?: string,
		nextId?: string,
	): Promise<WorkDayDto[]> {
		const pageLimit = limit ?? 1000;
		if (!Number.isInteger(pageLimit) || pageLimit < 1 || pageLimit > 1000) {
			throw new BadRequestException('limit must be an integer between 1 and 1000.');
		}

		if ((nextCreatedAt === undefined) !== (nextId === undefined)) {
			throw new BadRequestException('Both pagination cursor values are required.');
		}

		const dateRanges: Array<[string, Date | undefined, Date | undefined]> = [
			['start_date_work_day', start_date_work_day_start_range, start_date_work_day_end_range],
			['finish_date_work_day', finish_date_work_day_start_range, finish_date_work_day_end_range],
		];

		for (const [rangeName, startDate, endDate] of dateRanges) {
			if (startDate !== undefined && !Number.isFinite(startDate.getTime())) {
				throw new BadRequestException(`${rangeName} start must be a valid date.`);
			}
			if (endDate !== undefined && !Number.isFinite(endDate.getTime())) {
				throw new BadRequestException(`${rangeName} end must be a valid date.`);
			}
			if (startDate !== undefined && endDate !== undefined && startDate > endDate) {
				throw new BadRequestException(`${rangeName} start must not be after its end.`);
			}
		}

		if (
			start_date_work_day_start_range !== undefined &&
			finish_date_work_day_end_range !== undefined &&
			start_date_work_day_start_range > finish_date_work_day_end_range
		) {
			throw new BadRequestException('The work day start date must not be after its finish date.');
		}

		if (
			final_pretty_cash_start_range !== undefined &&
			!Number.isFinite(final_pretty_cash_start_range)
		) {
			throw new BadRequestException('final_pretty_cash_start_range must be a finite number.');
		}
		if (
			final_pretty_cash_end_range !== undefined &&
			!Number.isFinite(final_pretty_cash_end_range)
		) {
			throw new BadRequestException('final_pretty_cash_end_range must be a finite number.');
		}
		if (
			final_pretty_cash_start_range !== undefined &&
			final_pretty_cash_end_range !== undefined &&
			final_pretty_cash_start_range > final_pretty_cash_end_range
		) {
			throw new BadRequestException('final_pretty_cash_start_range must not exceed final_pretty_cash_end_range.');
		}

		const limit_to_use = pageLimit + 1;

		const workDays: WorkDayEntity[] = await this.workDayRepository.listWorkDays(
			limit_to_use,
			start_date_work_day_start_range,
			start_date_work_day_end_range,
			finish_date_work_day_start_range,
			finish_date_work_day_end_range,
			final_pretty_cash_start_range,
			final_pretty_cash_end_range,
			id_route_day,
			id_user,
			id_pay_stub,
			include_null_finish_date_work_day,
			include_null_final_pretty_cash,
			nextCreatedAt,
			nextId,
		);

		return workDays.map((workDay) => this.mapper.toDto(workDay));
	}
}
