// Enums
import { DAY_OPERATIONS_ENUM } from "@/src/business-operation-route/core/enums/day-operations.enum";

// Object values
import { NoteObjectValue } from "@/src/business-operation-route/core/value-objects/note.object-value";

// Entities
import { WorkDayOperationHistoricEntity } from "@/src/business-operation-route/core/entities/work-day-operation-historic.entity";
import { WorkDayEntity } from "@/src/business-operation-route/core/entities/work-day.entity";

export abstract class WorkDayRepository {
  abstract insertWorkDay(work_day: WorkDayEntity): Promise<void>;
  abstract insertWorkDayNote(id_work_day: string, work_day: NoteObjectValue): Promise<void>;
  abstract updateWorkDayEntity(work_day: WorkDayEntity): Promise<void>;
  abstract insertWorkDayHistoric(work_day_operations_historic: WorkDayOperationHistoricEntity[]): Promise<void>;
  abstract listWorkDays(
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
		include_null_finish_date_work_day?: boolean,
		include_null_final_pretty_cash?: boolean,
		nextCreatedAt?: string,
		nextId?: string,
  ): Promise<WorkDayEntity[]>;
  abstract listWorkDaysHistoric(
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
  ): Promise<WorkDayOperationHistoricEntity[]>;
  abstract retrieveWorkDayByWorkDayId(work_day_id: string[]): Promise<WorkDayEntity[]>;
  abstract retrieveWorkDayOperationsHistoricByWorkDayId(work_day_id: string[]): Promise<WorkDayOperationHistoricEntity[]>;
  abstract retrieveWorkDayOperationsHistoricByWorkDayOperationId(work_day_operation_id: string[]): Promise<WorkDayOperationHistoricEntity[]>;
}