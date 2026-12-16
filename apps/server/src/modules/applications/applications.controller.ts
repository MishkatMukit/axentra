import type { Application, ApplicationDetail, Funnel, ListApplicationsQuery } from "@axentra/contracts";
import httpStatus from "http-status";
import catchAsync from "../../shared/utils/catchAsync.js";
import sendResponse from "../../shared/utils/sendResponse.js";
import { applicationsService } from "./applications.service.js";

const create = catchAsync(async (req, res) => {
  sendResponse<ApplicationDetail>(res, {
    success: true,
    statusCode: httpStatus.CREATED,
    message: "Application created",
    data: await applicationsService.create(req.user!.id, req.body),
  });
});

const list = catchAsync(async (req, res) => {
  const { data, meta } = await applicationsService.list(req.user!.id, req.query as unknown as ListApplicationsQuery);
  sendResponse<Application[]>(res, { success: true, statusCode: httpStatus.OK, message: "Applications retrieved", data, meta });
});

const get = catchAsync(async (req, res) => {
  sendResponse<ApplicationDetail>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Application retrieved",
    data: await applicationsService.getDetail(req.user!.id, String(req.params.id)),
  });
});

const update = catchAsync(async (req, res) => {
  sendResponse<ApplicationDetail>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Application updated",
    data: await applicationsService.update(req.user!.id, String(req.params.id), req.body),
  });
});

const changeStatus = catchAsync(async (req, res) => {
  sendResponse<ApplicationDetail>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Status updated",
    data: await applicationsService.changeStatus(req.user!.id, String(req.params.id), req.body),
  });
});

const funnel = catchAsync(async (req, res) => {
  sendResponse<Funnel>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Funnel computed",
    data: await applicationsService.funnel(req.user!.id),
  });
});

const remove = catchAsync(async (req, res) => {
  await applicationsService.remove(req.user!.id, String(req.params.id));
  res.status(httpStatus.NO_CONTENT).end();
});

export const applicationsController = { create, list, get, update, changeStatus, remove, funnel };
