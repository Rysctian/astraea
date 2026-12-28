import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  type CreateHolidayDto,
  type CreateHolidayTemplateDto,
  type CreateHolidayTypeDto,
  createHolidaySchema,
  createHolidayTemplateSchema,
  createHolidayTypeSchema,
  type HolidayListResponse,
  type HolidayRecord,
  type HolidayTemplateRecord,
  type HolidayTypeRecord,
  holidayIdParamSchema,
  type ListHolidaysQuery,
  type ListHolidayTemplatesQuery,
  type LoadHolidayPresetDto,
  type LoadHolidayPresetResult,
  listHolidaysQuerySchema,
  listHolidayTemplatesQuerySchema,
  loadHolidayPresetSchema,
  type UpdateHolidayDto,
  type UpdateHolidayTemplateDto,
  type UpdateHolidayTypeDto,
  updateHolidaySchema,
  updateHolidayTemplateSchema,
  updateHolidayTypeSchema,
} from "@starter/shared";
import { type AuthenticatedFastifyRequest, SessionAuthGuard } from "../auth/auth.guard.js";
import { HolidaysService } from "./holidays.service.js";

@ApiTags("holidays")
@Controller("holidays")
@UseGuards(SessionAuthGuard)
export class HolidaysController {
  constructor(@Inject(HolidaysService) private readonly holidaysService: HolidaysService) {}

  @Get()
  @ApiOperation({ summary: "List holidays and work suspensions with calendar date-range overlap" })
  list(
    @Query({ schema: listHolidaysQuerySchema }) query: ListHolidaysQuery,
  ): Promise<HolidayListResponse> {
    return this.holidaysService.list(query);
  }

  @Get("types")
  @ApiOperation({ summary: "List built-in and custom holiday types" })
  listHolidayTypes(): Promise<HolidayTypeRecord[]> {
    return this.holidaysService.listHolidayTypes();
  }

  @Post("types")
  @ApiOperation({ summary: "Create a custom holiday type" })
  createHolidayType(
    @Body({ schema: createHolidayTypeSchema }) body: CreateHolidayTypeDto,
  ): Promise<HolidayTypeRecord> {
    return this.holidaysService.createHolidayType(body);
  }

  @Patch("types/:id")
  @ApiOperation({ summary: "Update a holiday type" })
  updateHolidayType(
    @Param({ schema: holidayIdParamSchema }) params: { id: number },
    @Body({ schema: updateHolidayTypeSchema }) body: UpdateHolidayTypeDto,
  ): Promise<HolidayTypeRecord> {
    return this.holidaysService.updateHolidayType(params.id, body);
  }

  @Delete("types/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a custom holiday type" })
  removeHolidayType(
    @Param({ schema: holidayIdParamSchema }) params: { id: number },
  ): Promise<void> {
    return this.holidaysService.removeHolidayType(params.id);
  }

  @Get("templates")
  @ApiOperation({ summary: "List reusable holiday setup templates for quick calendar tagging" })
  listTemplates(
    @Query({ schema: listHolidayTemplatesQuerySchema }) query: ListHolidayTemplatesQuery,
  ): Promise<HolidayTemplateRecord[]> {
    return this.holidaysService.listTemplates(query);
  }

  @Post("templates")
  @ApiOperation({ summary: "Create a reusable holiday setup template" })
  createTemplate(
    @Body({ schema: createHolidayTemplateSchema }) body: CreateHolidayTemplateDto,
  ): Promise<HolidayTemplateRecord> {
    return this.holidaysService.createTemplate(body);
  }

  @Patch("templates/:id")
  @ApiOperation({ summary: "Update a reusable holiday setup template" })
  updateTemplate(
    @Param({ schema: holidayIdParamSchema }) params: { id: number },
    @Body({ schema: updateHolidayTemplateSchema }) body: UpdateHolidayTemplateDto,
  ): Promise<HolidayTemplateRecord> {
    return this.holidaysService.updateTemplate(params.id, body);
  }

  @Delete("templates/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a reusable holiday setup template" })
  removeTemplate(@Param({ schema: holidayIdParamSchema }) params: { id: number }): Promise<void> {
    return this.holidaysService.removeTemplate(params.id);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a single holiday record by ID" })
  getById(@Param({ schema: holidayIdParamSchema }) params: { id: number }): Promise<HolidayRecord> {
    return this.holidaysService.getById(params.id);
  }

  @Post()
  @ApiOperation({ summary: "Tag a new holiday or work suspension on the calendar" })
  create(
    @Body({ schema: createHolidaySchema }) body: CreateHolidayDto,
    @Req() request: AuthenticatedFastifyRequest,
  ): Promise<HolidayRecord> {
    return this.holidaysService.create(body, request.authUser);
  }

  @Post("presets/ph")
  @ApiOperation({ summary: "Idempotently load standard Philippine holidays for a target year" })
  loadPresets(
    @Body({ schema: loadHolidayPresetSchema }) body: LoadHolidayPresetDto,
    @Req() request: AuthenticatedFastifyRequest,
  ): Promise<LoadHolidayPresetResult> {
    return this.holidaysService.loadPhilippinePresets(body.year, request.authUser);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update an existing holiday or work suspension tag" })
  update(
    @Param({ schema: holidayIdParamSchema }) params: { id: number },
    @Body({ schema: updateHolidaySchema }) body: UpdateHolidayDto,
  ): Promise<HolidayRecord> {
    return this.holidaysService.update(params.id, body);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a holiday tag" })
  remove(@Param({ schema: holidayIdParamSchema }) params: { id: number }): Promise<void> {
    return this.holidaysService.remove(params.id);
  }
}
