/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/

import {
  type ContextRealityModelProps,
  type OrbitGtBlobProps,
  RealityDataFormat,
  RealityDataProvider,
} from "@itwin/core-common";
import { IModelApp, type IModelConnection, type ViewState3d } from "@itwin/core-frontend";
import { Angle, Point3d, Vector3d } from "@itwin/core-geometry";
import {
  RealityDataAccessClient,
  type RealityDataResponse,
} from "@itwin/reality-data-client";
import { ScenesClient } from "./ScenesClient";

/**
 * ScenesCache class that caches scenes and reality models for the sample.
 */
export class ScenesCache {
  private static scenesDataCache = new Map<string, any[]>();
  private static realityModels = new Map<string, ContextRealityModelProps>();

  /**
   * Populate the cache of reality models for the iTwin.
   * @param imodel IModelConnection
   * @returns
   */
  public static async populateRealityModels(
    imodel: IModelConnection,
  ): Promise<void> {
    const authClient = IModelApp.authorizationClient;
    if (ScenesCache.realityModels.size > 0 || !authClient) {
      return;
    }

    const RealityDataClient = new RealityDataAccessClient();
    const available: RealityDataResponse =
      await RealityDataClient.getRealityDatas(
        await authClient.getAccessToken(),
        imodel.iTwinId,
        undefined,
      );

    for (const rdEntry of available.realityDatas) {
      const name =
        undefined !== rdEntry.displayName ? rdEntry.displayName : rdEntry.id;
      const rdSourceKey = {
        provider: RealityDataProvider.ContextShare,
        format:
          rdEntry.type === "OPC"
            ? RealityDataFormat.OPC
            : RealityDataFormat.ThreeDTile,
        id: rdEntry.id,
      };
      const tilesetUrl = await IModelApp.realityDataAccess?.getRealityDataUrl(
        imodel.iTwinId,
        rdSourceKey.id,
      );
      if (tilesetUrl) {
        const entry: ContextRealityModelProps = {
          rdSourceKey,
          tilesetUrl,
          name,
          description: rdEntry?.description,
          realityDataId: rdSourceKey.id,
        };

        if (entry.realityDataId) {
          ScenesCache.realityModels.set(entry.realityDataId, entry);
          console.log(`realityDataId: ${entry.realityDataId}, ${entry.name}`);
        }
      }
    }
  }

  /**
   * Get array of objects that make up a scene.
   * @param sceneId ID of the scene
   * @returns
   */
  public static async getSceneObjects(sceneId: string): Promise<any[]> {
    let sceneData: undefined | any[] = ScenesCache.scenesDataCache.get(sceneId);
    if (sceneData !== undefined) return sceneData;
    sceneData = await ScenesClient.getAllSceneObjects(sceneId);
    if (sceneData === undefined)
      throw new Error(`Could not find scene ${sceneId}`);
    ScenesCache.scenesDataCache.set(sceneId, sceneData);
    return sceneData;
  }

  /**
   * Apply the repository resource to the view.
   * @param sceneData The repository resource scene data.
   * @param newView The view on which to apply the repository resource.
   */
  private static async applyRepositoryResource(
    sceneData: any,
    newView: ViewState3d,
  ) {
    switch (sceneData.class) {
      case "RealityData":
        const crmProp = ScenesCache.realityModels.get(sceneData.id);
        if (crmProp) {
          let orbitGtBlob: OrbitGtBlobProps | undefined;
          if (crmProp.orbitGtBlob) {
            orbitGtBlob = {
              rdsUrl: crmProp.tilesetUrl,
              containerName: "",
              blobFileName: crmProp.orbitGtBlob.blobFileName,
              sasToken: "",
              accountName: crmProp.realityDataId ? crmProp.realityDataId : "",
            };
            crmProp.orbitGtBlob = orbitGtBlob;
          }
          newView.displayStyle.attachRealityModel(crmProp);
        }
        break;
      default:
        // Ignore any other kinds of repo resources for now
        break;
    }
  }

  /**
   * Apply the view3d to the view.
   * @param sceneData The view3d scene data.
   * @param newView The view on which to apply the view3d.
   */
  private static applyView3d(sceneData: any, newView: ViewState3d) {
    newView.lookAt({
      eyePoint: {
        x: sceneData.position.x,
        y: sceneData.position.y,
        z: sceneData.position.z,
      },
      targetPoint: Point3d.create(
        sceneData.position.x,
        sceneData.position.y,
        sceneData.position.z,
      ).plus(
        Vector3d.create(
          sceneData.direction.x,
          sceneData.direction.y,
          sceneData.direction.z,
        ),
      ),
      upVector: Vector3d.create(sceneData.up.x, sceneData.up.y, sceneData.up.z),
      lensAngle: sceneData.isOrthographic
        ? Angle.createDegrees(50)
        : newView.camera.getLensAngle(),
    });
  }

  /**
   * Apply a scene to the current view.
   * @param sceneId ID of the scene to apply.
   */
  public static async applyView(sceneId: string) {
    const vp = IModelApp.viewManager.selectedView;
    if (vp === undefined) throw new Error("Could not get the viewport");

    const sceneObjs = await ScenesCache.getSceneObjects(sceneId);
    const models = [...vp.displayStyle.settings.contextRealityModels.models];
    for (const model of models) {
      vp.displayStyle.detachRealityModelByNameAndUrl(model.name, model.url);
    }
    const newView = vp.view.clone() as ViewState3d;
    for (const obj of sceneObjs) {
      const sceneData = obj.data;
      switch (obj.kind) {
        case "RepositoryResource":
          await ScenesCache.applyRepositoryResource(sceneData, newView);
          break;
        case "View3d":
          ScenesCache.applyView3d(sceneData, newView);
          break;
        default:
          // Ignore other data
          break;
      }
    }
    vp.changeView(newView);
  }

  /**
   * Create a new scene from the current view.
   * @param displayName Name of the new scene.
   * @returns ID of the created scene.
   */
  public static async createScene(displayName: string): Promise<string> {
    const vp = IModelApp.viewManager.selectedView;
    if (vp === undefined) throw new Error("Could not get the viewport");
    const view = vp.view;
    const view3d = view as ViewState3d;
    const isCameraOn = vp.isCameraOn;
    const frustum = view3d.calculateFrustum();
    let eyePoint: Point3d;
    let directionVector: Vector3d;
    let upVector: Vector3d;
    if (isCameraOn) {
      eyePoint = view3d.getEyePoint();
      upVector = view.getUpVector(eyePoint);
      directionVector = Vector3d.createStartEnd(
        eyePoint,
        view.getTargetPoint(),
      );
    } else {
      // origin is the lower-left-front corner of the view rect projected onto the back plane, which in
      // an ortho view is the same as the lower-left-rear corner.
      // To get eye point, move origin to center of back plane then scale along view direction by back distance.
      const xVec = view.getXVector();
      const yVec = view.getYVector();
      const viewDirection = view.getZVector().negate();
      const delta = view.getExtents();
      eyePoint = view
        .getOrigin()
        .plus3Scaled(
          viewDirection,
          view3d.getBackDistance(),
          xVec,
          0.5 * delta.x,
          yVec,
          0.5 * delta.y,
        );
      upVector = yVec;
      directionVector = view.getZVector().negate();
    }

    let ecefTransform: number[] = [
      1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1,
    ];
    if (vp.iModel.isGeoLocated) {
      const rows: number[][] = vp.iModel.getEcefTransform().toRows();
      ecefTransform = [
        rows[0][0],
        rows[1][0],
        rows[2][0],
        0,
        rows[0][1],
        rows[1][1],
        rows[2][1],
        0,
        rows[0][2],
        rows[1][2],
        rows[2][2],
        0,
        rows[0][3],
        rows[1][3],
        rows[2][3],
        1,
      ];
    }
    const scene: any = {
      displayName,
      sceneData: {
        objects: [
          {
            displayName: "Default View",
            kind: "View3d",
            version: "1.0.0",
            data: {
              isOrthographic: !vp.isCameraOn,
              position: eyePoint.toJSONXYZ(),
              aspectRatio: vp.view.getAspectRatio(),
              direction: directionVector.toJSONXYZ(),
              up: upVector.toJSONXYZ(),
              near: frustum?.frontCenter.z ?? 0,
              far: frustum?.frontCenter.z ?? 100,
              ecefTransform,
            },
          },
        ],
      },
    };
    const createdScene: any = await ScenesClient.createScene(scene);
    if (createdScene === undefined)
      throw new Error(`Scene "${displayName}" could not be created.`);
    const sceneData = await ScenesClient.getAllSceneObjects(createdScene.id);
    if (sceneData === undefined)
      throw new Error(`Could not find scene ${createdScene.id}`);
    ScenesCache.scenesDataCache.set(createdScene.id, sceneData);
    return createdScene.id;
  }
}
