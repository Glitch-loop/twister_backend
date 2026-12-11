import { BadRequestException } from '@nestjs/common';

import { ListWorkDayQuery } from '@/src/business-operation-route/application/queries/list-work-day.query';
import { Mapper } from '@/src/business-operation-route/application/mappers/entity-dto.mapper';
import { WorkDayRepository } from '@/src/business-operation-route/core/interfaces/work-day.repository';

describe('ListWorkDayQuery', () => {
	const repository = {
		listWorkDays: jest.fn().mockResolvedValue([]),
	} as unknown as WorkDayRepository;
	const query = new ListWorkDayQuery(repository, new Mapper());

	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('rejects an invalid or reversed date range', async () => {
		await expect(
			query.execute(10, new Date('invalid'), new Date('2025-01-01T00:00:00.000Z')),
		).rejects.toBeInstanceOf(BadRequestException);

		await expect(
			query.execute(
				10,
				new Date('2025-01-02T00:00:00.000Z'),
				new Date('2025-01-01T00:00:00.000Z'),
			),
		).rejects.toBeInstanceOf(BadRequestException);

		expect(repository.listWorkDays).not.toHaveBeenCalled();
	});

	it('forwards the validated filters to the repository', async () => {
		const startDate = new Date('2025-01-01T00:00:00.000Z');
		const endDate = new Date('2025-01-31T00:00:00.000Z');

		await query.execute(
			10,
			startDate,
			endDate,
			undefined,
			undefined,
			42,
			42,
			['route'],
			['user'],
			['stub'],
		);

		expect(repository.listWorkDays).toHaveBeenCalledWith(
			11,
			startDate,
			endDate,
			undefined,
			undefined,
			42,
			42,
			['route'],
			['user'],
			['stub'],
			undefined,
			undefined,
			undefined,
			undefined,
		);
	});

	it('maps a null end date to the ongoing-work-day filter', async () => {
		const startDate = new Date('2025-01-01T00:00:00.000Z');

		await query.execute(
			10,
			startDate,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			true,
		);

		expect(repository.listWorkDays).toHaveBeenCalledWith(
			11,
			startDate,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			true,
			undefined,
			undefined,
			undefined,
		);
	});
});
