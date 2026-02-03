/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import {
  StagePanelLocation,
  StagePanelSection,
  type UiItemsProvider,
  type Widget,
  WidgetState,
} from "@itwin/appui-react";
import { SvgAdd, SvgDelete } from "@itwin/itwinui-icons-react";
import { Alert, IconButton, Tile, Tooltip } from "@itwin/itwinui-react";
import React from "react";
import "./Scenes.scss";
import { ScenesCache } from "./ScenesCache";
import { ScenesClient } from "./ScenesClient";

/**
 * Scene tile component.
 * @param props name of the scene tile properties.
 * @returns ScenesTile
 */
const ScenesTile = (props: {
  onSceneTileClick: (sceneId: string) => Promise<void>;
  scene: any;
  selectedId?: string;
}) => {
  const { onSceneTileClick, scene, selectedId } = props;

  /**
   * Scene Tile Div click handler.
   */
  const handleKeyDown = async () => {
    await onSceneTileClick(scene.id);
  };

  return (
    <div
      onClick={handleKeyDown}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      className="scenes-tile-div"
    >
      <Tile
        name={scene.displayName}
        isSelected={selectedId === scene.id}
        className="scenes-tile"
        description={scene.description}
        variant="default"
      />
    </div>
  );
};

/**
 * Scenes Tile List
 * @param props name of the ScenesTileList props.
 * @returns ScenesTileList
 */
const ScenesTileList = (props: {
  onSceneTileClick: (sceneId: string) => Promise<void>;
  selectedId?: string;
  scenesMinCache: any[];
}) => {
  const { onSceneTileClick, selectedId, scenesMinCache } = props;

  return (
    <>
      {scenesMinCache.map((scene) => (
        <ScenesTile
          key={scene.id}
          scene={scene}
          onSceneTileClick={onSceneTileClick}
          selectedId={selectedId}
        />
      ))}
    </>
  );
};

/**
 * Scenes Widget.
 * @returns ScenesWidget
 */
const ScenesWidget = () => {
  const [selectedSceneId, setSelectedceneId] = React.useState<
    string | undefined
  >();
  const [scenesMinCache, setScenesMinCache] = React.useState<any[]>([]);

  // Initial load of scenes when component mounts
  React.useEffect(() => {
    const loadScenes = async () => {
      try {
        const scenes = await ScenesClient.getAllScenes();
        setScenesMinCache(scenes ?? []);
      } catch (error) {
        console.error("Error loading scenes:", error);
      }
    };

    void loadScenes();
  }, []);

  // Handle viewing a scene when a scene tile is clicked.
  const handleViewScene = async (sceneId: string): Promise<void> => {
    try {
      console.log(`Apply scene ${sceneId}`);
      setSelectedceneId(sceneId);
      await ScenesCache.applyView(sceneId);
    } catch (error) {
      alert("Error on applying scene, please check console for more info.");
      console.error(error);
    }
  };

  return (
    <div className="scenes-wrapper">
      <div className="scenes-banner">
        <Alert type="informational">
          Click on the plus button to add a new scene. <br />
          Click on a scene below to select and apply it. <br />
          Click on the trash button to delete the selected scene.
        </Alert>
      </div>
      <div className="scenes-controls">
        <Tooltip content={`Add a scene`}>
          <IconButton
            size="small"
            onClick={async () => {
              await ScenesCache.createScene("A New Scene");
              setScenesMinCache((await ScenesClient.getAllScenes()) ?? []);
            }}
            label="Add Scene"
          >
            <SvgAdd />
          </IconButton>
        </Tooltip>
        <Tooltip content={`Add a scene`}>
          <IconButton
            size="small"
            onClick={async () => {
              await ScenesClient.deleteScene(selectedSceneId);
              setScenesMinCache((await ScenesClient.getAllScenes()) ?? []);
            }}
            label="Delete Scene"
          >
            <SvgDelete />
          </IconButton>
        </Tooltip>
      </div>
      <div className="scenes-tile-list">
        <ScenesTileList
          onSceneTileClick={handleViewScene}
          selectedId={selectedSceneId}
          scenesMinCache={scenesMinCache}
        />
      </div>
    </div>
  );
};

/**
 * Scenes Widget Provider.
 */
export class ScenesWidgetProvider implements UiItemsProvider {
  public readonly id: string = "ScenesWidgetProvider";

  // Provide the Scenes widget in the right panel.
  public provideWidgets(
    _stageId: string,
    _stageUsage: string,
    location: StagePanelLocation,
    _section?: StagePanelSection,
  ): ReadonlyArray<Widget> {
    const widgets: Widget[] = [];
    if (
      location === StagePanelLocation.Right &&
      _section === StagePanelSection.Start
    ) {
      widgets.push({
        id: "ScenesWidget",
        label: "Scenes",
        defaultState: WidgetState.Open,
        content: <ScenesWidget />,
      });
    }
    return widgets;
  }
}
