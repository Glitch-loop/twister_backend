import { Injectable } from '@nestjs/common';

import { WorkDayRepository } from '@/src/business-operation-route/core/interfaces/work-day.repository';
import { WorkDayEntity } from '@/src/business-operation-route/core/entities/work-day.entity';
import { WorkDayOperationHistoricEntity } from '@/src/business-operation-route/core/entities/work-day-operation-historic.entity';
import { NoteObjectValue } from '@/src/business-operation-route/core/value-objects/note.object-value';

import { WorkDayModel } from '@/src/business-operation-route/application/models/work-day.model';
import { WorkDayNoteModel } from '@/src/business-operation-route/application/models/work-day-note.model';
import { WorkDayOperationHistoricModel } from '@/src/business-operation-route/application/models/work-day-operation-historic.model';
import { Mapper } from '@/src/business-operation-route/application/mappers/entity-model.mapper';
import { DAY_OPERATIONS_ENUM } from '@/src/business-operation-route/core/enums/day-operations.enum';

import { SupabaseDataSource } from '@/src/shared/infrastructure/datasources/supabase-data-source';

@Injectable()
export class WorkDaySupabaseRepository implements WorkDayRepository {
	constructor(
		private readonly supabaseDataSource: SupabaseDataSource,
		private readonly mapper: Mapper,
	) {}

	private get supabase() {
		return this.supabaseDataSource.getClient();
	}

	async insertWorkDay(work_day: WorkDayEntity): Promise<void> {
		try {
			const workDayModel: WorkDayModel = this.mapper.toModel(work_day);

			const { error } = await this.supabase
				.from('work_days')
				.insert(workDayModel);

			if (error) {
				throw new Error(`Failed to insert work day: ${error.message}`);
			}

			if (work_day.notes.length > 0) {
				const workDayNoteModels: WorkDayNoteModel[] = work_day.notes.map((note) =>
					this.mapper.toModel(note),
				);

				const { error: notesError } = await this.supabase
					.from('work_day_notes')
					.insert(workDayNoteModels);

				if (notesError) {
					throw new Error(`Failed to insert work day notes: ${notesError.message}`);
				}
			}
		} catch (error) {
			throw new Error(
				`Failed to insert work day: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	async updateWorkDayEntity(work_day: WorkDayEntity): Promise<void> {
		try {
			const workDayModel: WorkDayModel = this.mapper.toModel(work_day);

			const payload: Partial<WorkDayModel> = {
				start_date: workDayModel.start_date,
				finish_date: workDayModel.finish_date,
				start_petty_cash: workDayModel.start_petty_cash,
				final_petty_cash: workDayModel.final_petty_cash,
				id_route_day: workDayModel.id_route_day,
				id_user: workDayModel.id_user,
				id_payment_stub: workDayModel.id_payment_stub,
			};

			const { error } = await this.supabase
				.from('work_days')
				.update(payload)
				.eq('id_work_day', workDayModel.id_work_day);

			if (error) {
				throw new Error(`Failed to update work day: ${error.message}`);
			}
		} catch (error) {
			throw new Error(
				`Failed to update work day: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	async insertWorkDayNote(id_work_day: string, work_day: NoteObjectValue): Promise<void> {
		try {
			const workDayNoteModel: WorkDayNoteModel = {
				...this.mapper.toModel(work_day),
				id_work_day,
			};

			const { error } = await this.supabase
				.from('work_day_notes')
				.insert(workDayNoteModel);

			if (error) {
				throw new Error(`Failed to insert work day note: ${error.message}`);
			}
		} catch (error) {
			throw new Error(
				`Failed to insert work day note: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	async insertWorkDayHistoric(work_day_operations_historic: WorkDayOperationHistoricEntity[]): Promise<void> {
		try {
			if (work_day_operations_historic.length === 0) {
				return;
			}

			const historicModel: WorkDayOperationHistoricModel[] = work_day_operations_historic.map((historic) =>
				this.mapper.toModel(historic),
			);

			const { error } = await this.supabase
				.from('work_day_operations_historic')
				.insert(historicModel);

			if (error) {
				throw new Error(`Failed to insert work day operation historic: ${error.message}`);
			}
		} catch (error) {
			throw new Error(
				`Failed to insert work day operation historic: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	listWorkDays(
		limit: number,
		start_date_work_day_start_range?: Date,
		start_date_work_day_end_range?: Date,
		finish_date_work_day_start_range?: Date,
		finish_date_work_day_end_range?: Date,
		final_pretty_cash_start_range?: number,
		final_pretty_cash_end_range?: number,
		id_route_day?: string[],
		id_user?: string[],
		id_pay_stub?: string[],
		null_finish_date_work_day?: boolean,
		null_final_pretty_cash?: boolean,
		nextCreatedAt?: string,
		nextId?: string,
	): Promise<WorkDayEntity[]> {
		return this.executeListWorkDays(
			limit,
			start_date_work_day_start_range,
			start_date_work_day_end_range,
			finish_date_work_day_start_range,
			finish_date_work_day_end_range,
			final_pretty_cash_start_range,
			final_pretty_cash_end_range,
			id_route_day,
			id_user,
			id_pay_stub,
			null_finish_date_work_day,
			null_final_pretty_cash,
			nextCreatedAt,
			nextId,
		);
	}

	listWorkDaysHistoric(
		limit: number,
		start_date?: Date,
		end_date?: Date,
		id_location?: string[],
		id_route_transaction?: string[],
		id_route_day?: string[],
		operation_type?: DAY_OPERATIONS_ENUM[],
		id_work_day?: string[],
		nextCreatedAt?: string,
		nextId?: string,
	): Promise<WorkDayOperationHistoricEntity[]> {
		return this.executeListWorkDaysHistoric(
			limit,
			start_date,
			end_date,
			id_location,
			id_route_transaction,
			id_route_day,
			operation_type,
			id_work_day,
			nextCreatedAt,
			nextId,
		);
	}

	async retrieveWorkDayByWorkDayId(work_day_id: string[]): Promise<WorkDayEntity[]> {
		if (work_day_id.length === 0) {
			return [];
		}

		try {
			const { data, error } = await this.supabase
				.from('work_days')
				.select('*')
				.in('id_work_day', work_day_id);

			if (error) {
				throw new Error(`Failed to retrieve work days by id: ${error.message}`);
			}

			const workDayModels = (data ?? []) as WorkDayModel[];
			return this.composeWorkDays(workDayModels);
		} catch (error) {
			throw new Error(
				`Failed to retrieve work days by id: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	async retrieveWorkDayOperationsHistoricByWorkDayId(work_day_id: string[]): Promise<WorkDayOperationHistoricEntity[]> {
		if (work_day_id.length === 0) {
			return [];
		}

		try {
			const { data, error } = await this.supabase
				.from('work_day_operations_historic')
				.select('*')
				.in('id_work_day', work_day_id);

			if (error) {
				throw new Error(`Failed to retrieve work day operations historic by work day id: ${error.message}`);
			}

			return ((data ?? []) as WorkDayOperationHistoricModel[])
				.map((model) => this.mapper.toDomainObject(model));
		} catch (error) {
			throw new Error(
				`Failed to retrieve work day operations historic by work day id: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	async retrieveWorkDayOperationsHistoricByWorkDayOperationId(work_day_operation_id: string[]): Promise<WorkDayOperationHistoricEntity[]> {
		if (work_day_operation_id.length === 0) {
			return [];
		}

		try {
			const { data, error } = await this.supabase
				.from('work_day_operations_historic')
				.select('*')
				.in('id_work_day_operation', work_day_operation_id);

			if (error) {
				throw new Error(`Failed to retrieve work day operations historic by work day id: ${error.message}`);
			}

			return ((data ?? []) as WorkDayOperationHistoricModel[])
				.map((model) => this.mapper.toDomainObject(model));
		} catch (error) {
			throw new Error(
				`Failed to retrieve work day operations historic by work day id: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	private async executeListWorkDays(
		limit: number,
		start_date_work_day_start_range?: Date,
		start_date_work_day_end_range?: Date,
		finish_date_work_day_start_range?: Date,
		finish_date_work_day_end_range?: Date,
		final_pretty_cash_start_range?: number,
		final_pretty_cash_end_range?: number,
		id_route_day?: string[],
		id_user?: string[],
		id_pay_stub?: string[],
		null_finish_date_work_day?: boolean,
		null_final_pretty_cash?: boolean,
		nextCreatedAt?: string,
		nextId?: string,
	): Promise<WorkDayEntity[]> {
		try {
			let query = this.supabase
				.from('work_days')
				.select('*')
				.order('start_date', { ascending: false })
				.order('id_work_day', { ascending: false })
				.limit(limit);


			if (id_route_day && id_route_day.length > 0) query = query.in('id_route_day', id_route_day);
			if (id_user && id_user.length > 0) query = query.in('id_user', id_user);
			if (id_pay_stub && id_pay_stub.length > 0) query = query.in('id_payment_stub', id_pay_stub);

			// About start date of a work day.
			if (start_date_work_day_start_range !== undefined) {
				query = query.gte('start_date', start_date_work_day_start_range.toISOString());
			}
			if (start_date_work_day_end_range !== undefined) {
				query = query.lte('start_date', start_date_work_day_end_range.toISOString());
			}

			// About finish date of a work day.
			const finishDateFilters: string[] = [];
			if (finish_date_work_day_start_range !== undefined) {
				finishDateFilters.push(`finish_date.gte."${finish_date_work_day_start_range.toISOString()}"`);
			}
			if (finish_date_work_day_end_range !== undefined) {
				finishDateFilters.push(`finish_date.lte."${finish_date_work_day_end_range.toISOString()}"`);
			}
			if (null_finish_date_work_day !== undefined) {
				if (null_finish_date_work_day) query = query.is('finish_date', null);
				else query = query.not('finish_date', 'is', null);
				//  else {
				// 	const finishDateRange = finishDateFilters.length === 1
				// 		? finishDateFilters[0]
				// 		: `and(${finishDateFilters.join(',')})`;
				// 	query = query.or(`finish_date.is.null,${finishDateRange}`);
				// }
			} else {
				if (finish_date_work_day_start_range !== undefined) {
					query = query.gte('finish_date', finish_date_work_day_start_range.toISOString());
				}
				if (finish_date_work_day_end_range !== undefined) {
					query = query.lte('finish_date', finish_date_work_day_end_range.toISOString());
				}
			}

			// About final pretty cash
			const finalPrettyCashFilters: string[] = [];
			if (final_pretty_cash_start_range !== undefined) {
				finalPrettyCashFilters.push(`final_petty_cash.gte.${final_pretty_cash_start_range}`);
			}
			if (final_pretty_cash_end_range !== undefined) {
				finalPrettyCashFilters.push(`final_petty_cash.lte.${final_pretty_cash_end_range}`);
			}
			if (null_final_pretty_cash !== undefined) {
				if (null_final_pretty_cash) query = query.is('final_petty_cash', null);
				else query = query.not('final_petty_cash', 'is', null);				
				// else {
				// 	const finalPrettyCashRange = finalPrettyCashFilters.length === 1
				// 		? finalPrettyCashFilters[0]
				// 		: `and(${finalPrettyCashFilters.join(',')})`;
				// 	query = query.or(`final_petty_cash.is.null,${finalPrettyCashRange}`);
				// }
			} else {
				if (final_pretty_cash_start_range !== undefined) {
					query = query.gte('final_petty_cash', final_pretty_cash_start_range);
				}
				if (final_pretty_cash_end_range !== undefined) {
					query = query.lte('final_petty_cash', final_pretty_cash_end_range);
				}
			}

			if (nextCreatedAt && nextId) {
				query = query.or(
					`start_date.lt."${nextCreatedAt}",and(start_date.eq."${nextCreatedAt}",id_work_day.lt."${nextId}")`,
				);
			}

			const { data, error } = await query;

			if (error) {
				throw new Error(`Failed to list work days: ${error.message}`);
			}

			return this.composeWorkDays((data ?? []) as WorkDayModel[]);
		} catch (error) {
			throw new Error(`Failed to list work days: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	private async executeListWorkDaysHistoric(
		limit: number,
		start_date_created_at?: Date,
		end_date_created_at?: Date,
		id_location?: string[],
		id_route_transaction?: string[],
		id_route_day?: string[],
		operation_type?: DAY_OPERATIONS_ENUM[],
		id_work_day?: string[],
		nextCreatedAt?: string,
		nextId?: string,
	): Promise<WorkDayOperationHistoricEntity[]> {
		try {
			let query = this.supabase
				.from('work_day_operations_historic')
				.select('*')
				.order('created_at', { ascending: false })
				.order('id_work_day_operation', { ascending: false })
				.limit(limit);

			if (start_date_created_at) query = query.gte('created_at', start_date_created_at.toISOString());
			if (end_date_created_at) query = query.lte('created_at', end_date_created_at.toISOString());
			if (id_location !== undefined) query = query.in('id_location', id_location);
			if (id_route_transaction && id_route_transaction.length > 0) query = query.in('id_route_transaction', id_route_transaction);
			if (id_route_day && id_route_day.length > 0) query = query.in('id_route_day', id_route_day);
			if (operation_type && operation_type.length > 0) query = query.in('id_operation_type', operation_type);
			if (id_work_day && id_work_day.length > 0) query = query.in('id_work_day', id_work_day);

			if (nextCreatedAt && nextId) {
				query = query.or(
					`created_at.lt."${nextCreatedAt}",and(created_at.eq."${nextCreatedAt}",id_work_day_operation.lt."${nextId}")`,
				);
			}

			const { data, error } = await query;

			if (error) {
				throw new Error(`Failed to list work day operations historic: ${error.message}`);
			}

			return ((data ?? []) as WorkDayOperationHistoricModel[])
				.map((model) => this.mapper.toDomainObject(model));
		} catch (error) {
			throw new Error(
				`Failed to list work day operations historic: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	private async composeWorkDays(workDayModels: WorkDayModel[]): Promise<WorkDayEntity[]> {
		console.log("Composing workDayModels: ", workDayModels)
		if (workDayModels.length === 0) {
			return [];
		}

		const ids = workDayModels.map((model) => model.id_work_day);
		const notes = await this.retrieveWorkDayNotes(ids);
		const notesByWorkDay = new Map<string, WorkDayNoteModel[]>();

		for (const note of notes) {
			const current = notesByWorkDay.get(note.id_work_day) ?? [];
			current.push(note);
			notesByWorkDay.set(note.id_work_day, current);
		}

		return workDayModels.map((model) =>
			this.mapper.toDomainObject(model, notesByWorkDay.get(model.id_work_day) ?? []),
		);
	}

	private async retrieveWorkDayNotes(workDayIds: string[]): Promise<WorkDayNoteModel[]> {
		if (workDayIds.length === 0) {
			return [];
		}

		const { data, error } = await this.supabase
			.from('work_day_notes')
			.select('*')
			.in('id_work_day', workDayIds);

		if (error) {
			throw new Error(`Failed to retrieve work day notes: ${error.message}`);
		}

		return (data ?? []) as WorkDayNoteModel[];
	}
}
