import { CheckIcon } from "@heroicons/react/24/outline";
import type { ComponentType, SVGProps } from "react";

interface IconTileProps {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/** 52 px tinted square with a green outline icon. */
export const IconTile = ({ icon: TileIcon }: IconTileProps) => (
  <span className="inline-flex h-[52px] w-[52px] items-center justify-center self-start rounded bg-primary-100 text-primary-500">
    <TileIcon className="h-6 w-6" aria-hidden="true" />
  </span>
);

/** 64 px lime circle with a dark tick. */
export const SuccessMark = () => (
  <span className="inline-flex h-16 w-16 items-center justify-center self-start rounded-pill bg-lime text-content">
    <CheckIcon className="h-8 w-8 stroke-2" aria-hidden="true" />
  </span>
);
