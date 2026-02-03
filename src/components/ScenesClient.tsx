/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { assert } from "@itwin/core-bentley";
import { IModelApp, type IModelConnection } from "@itwin/core-frontend";
import type { Authorization } from "@itwin/imodels-client-management";

interface ProjectContext {
  iModelId?: string;
  iTwinId: string;
}

/**
 * ScenesClient class that calls the iTwin Platform Scenes API.
 */
export class ScenesClient {
  /** Get token authorization */
  private static async getAuthorization(): Promise<Authorization> {
    if (!IModelApp.authorizationClient)
      throw new Error(
        "AuthorizationClient is not defined. Most likely IModelApp.startup was not called yet.",
      );

    const token = await IModelApp.authorizationClient.getAccessToken();
    const parts = token.split(" ");
    return parts.length === 2
      ? { scheme: parts[0], token: parts[1] }
      : { scheme: "Bearer", token };
  }

  // default initialization, will be replaced when the app loads.
  private static _projectContext: ProjectContext;

  /** Creates a context with all API request will be made in. */
  public static async populateContext(iModel: IModelConnection) {
    if (ScenesClient._projectContext) return;

    const iTwinId = iModel.iTwinId;
    const iModelId = iModel.iModelId;
    assert(iTwinId !== undefined);
    ScenesClient._projectContext = { iTwinId, iModelId };
  }

  /** Creates a scene in version using REST API.  Will response with JSON list of all scenes associated with the iTwin. This endpoint returns all data for a scene.
   * Read more at {@link https://dev-developer.bentley.com/apis/scenes/operations/get-scene/}
   * @return An OK response will be formatted as follows:
   * ```
   * {
      "scene": {
        "id": "eda9e67f-24a3-4bd5-aeca-981d2abdb610",
        "displayName": "Construction Site Overview",
        "description": "Bridge construction site showing pier placement and equipment staging areas.",
        "iTwinId": "1ba4c28a-e518-42d4-85e4-ff9f9ef44bb6",
        "sceneData": {
          "objects": [{
            "id": "1f0b88f0-9d0b-4fd2-88dc-390add547c7f",
            "displayName": "Example Object",
            "kind": "Layer",
            "version": "1.0.0",
            "data": {
              "visible": false
            }
          }]
        },
        "createdById": "37f457a6-25fd-4d4a-8947-974b690158be",
        "creationTime": "2025-05-04T04:14:08Z",
        "lastModified": "2025-05-07T01:15:25Z"
      }
    }
   * ```
   */
  public static async createScene(scene: any): Promise<any> {
    const { iTwinId } = ScenesClient._projectContext;
    const authorization = await this.getAuthorization();
    const url = `https://api.bentley.com/scenes/?iTwinId=${iTwinId}`;

    const options = {
      headers: {
        Authorization: `${authorization.scheme} ${authorization.token}`,
        Accept: "application/vnd.bentley.itwin-platform.v1+json",
        "Content-Type": "application/json",
      },
      method: "POST",
      body: JSON.stringify(scene),
    };

    try {
      const response = await fetch(url, options);
      if (!response.ok) throw new Error(response.statusText);
      const data = await response.json();
      return data?.scene;
    } catch (error) {
      console.error(error);
      return undefined;
    }
  }

  /** Delete the scene in version using REST API.
   * Read more at {@link https://developer.bentley.com/apis/scenes/operations/delete-scene/}
   */
  public static async deleteScene(
    sceneId: string | undefined,
  ): Promise<boolean> {
    if (sceneId === undefined) {
      return false;
    }

    const { iTwinId } = ScenesClient._projectContext;
    const authorization = await this.getAuthorization();
    const url = `https://api.bentley.com/scenes/${sceneId}?iTwinId=${iTwinId}`;

    const options = {
      headers: {
        Authorization: `${authorization.scheme} ${authorization.token}`,
        Accept: "application/vnd.bentley.itwin-platform.v1+json",
      },
      method: "DELETE",
    };

    try {
      const response = await fetch(url, options);
      if (!response.ok) throw new Error(response.statusText);
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  }

  /** Gets the scenes in version using REST API.  Will response with JSON list of all scenes associated with the iTwin. This endpoint returns metadata only.
   * Read more at {@link https://developer.bentley.com/apis/scenes/operations/get-all-scenes/}
   * @return An OK response will be formatted as follows:
   * ```
   * {
      "scenes": [{
        "id": "eda9e67f-24a3-4bd5-aeca-981d2abdb610",
        "displayName": "Construction Site Overview",
        "description": "Bridge construction site showing pier placement and equipment staging areas.",
        "iTwinId": "1ba4c28a-e518-42d4-85e4-ff9f9ef44bb6",
        "createdById": "37f457a6-25fd-4d4a-8947-974b690158be",
        "creationTime": "2025-05-04T04:14:08Z",
        "lastModified": "2025-05-07T01:15:25Z"
      }],
      "_links": {
        "self": {
          "href": "https://api.bentley.com/scenes?iTwinId=1ba4c28a-e518-42d4-85e4-ff9f9ef44bb6&$skip=0&$top=100"
        }
      }
    }
   * ```
   */
  public static async getAllScenes(): Promise<any[] | undefined> {
    const { iTwinId } = ScenesClient._projectContext;
    const authorization = await this.getAuthorization();
    const url = `https://api.bentley.com/scenes/?iTwinId=${iTwinId}&$top=100`;
    const options = {
      headers: {
        Authorization: `${authorization.scheme} ${authorization.token}`,
        Accept: "application/vnd.bentley.itwin-platform.v1+json",
      },
      method: "GET",
    };

    try {
      const response = await fetch(url, options);
      if (!response.ok) throw new Error(response.statusText);
      const data = await response.json();
      return data?.scenes as any[];
    } catch (error) {
      console.error(error);
      return undefined;
    }
  }

  /** Gets the scene in version using REST API.  Will response with JSON list of all scenes associated with the iTwin. This endpoint returns all data for a scene.
   * Read more at {@link https://dev-developer.bentley.com/apis/scenes/operations/get-scene/}
   * @return An OK response will be formatted as follows:
   * ```
   * {
      "objects": [{
        "id": "de0169c9-a30e-4c08-9b48-536dd9ad0388",
        "sceneId": "bf9972a3-a070-4d11-938f-01e29805ccf9",
        "kind": "View3d",
        "version": "1.0.0",
        "data": {
          "visible": false
        },
        "_links": {
        "self": {
            "href": "https://api.bentley.com/scenes/bf9972a3-a070-4d11-938f-01e29805ccf9/objects?iTwinId=1ba4c28a-e518-42d4-85e4-ff9f9ef44bb6&$skip=0&$top=100"
        }
      }
    }
   * ```
   */
  public static async getAllSceneObjects(
    sceneId: string,
  ): Promise<any[] | undefined> {
    const { iTwinId } = ScenesClient._projectContext;
    const authorization = await this.getAuthorization();
    const url = `https://api.bentley.com/scenes/${sceneId}/objects?iTwinId=${iTwinId}`;
    const options = {
      headers: {
        Authorization: `${authorization.scheme} ${authorization.token}`,
        Accept: "application/vnd.bentley.itwin-platform.v1+json",
      },
      method: "GET",
    };

    try {
      const response = await fetch(url, options);
      if (!response.ok) throw new Error(response.statusText);
      const data = await response.json();
      return data?.objects as any[];
    } catch (error) {
      console.error(error);
      return undefined;
    }
  }
}
