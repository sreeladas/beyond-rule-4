import * as React from "react"
import { cn } from "cn"
import { Tooltip as TooltipPrimitive } from "radix-ui"

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

function Tooltip({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn(
          "z-50 inline-flex w-fit max-w-xs origin-(--radix-tooltip-content-transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs text-background has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className="z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

// Radix tooltips ignore touch, so a tap pins the tooltip open here until a retap
// or a tap elsewhere. While pinned, Radix can't close it, such as on scroll.
function HoverOrTapTooltip({
  content,
  side,
  onOpenChange,
  children,
}: {
  content: React.ReactNode
  side?: "top" | "bottom"
  onOpenChange?: (open: boolean) => void
  children: React.ReactElement
}) {
  const [open, setOpen] = React.useState(false)
  const isPinned = React.useRef(false)

  const changeOpen = (next: boolean) => {
    setOpen(next)
    onOpenChange?.(next)
  }
  const togglePin = (event: React.PointerEvent) => {
    if (event.pointerType !== "touch") return
    isPinned.current = !isPinned.current
    changeOpen(isPinned.current)
  }

  return (
    <Tooltip
      open={open}
      onOpenChange={(next) => {
        if (!isPinned.current) changeOpen(next)
      }}
      disableHoverableContent
    >
      <TooltipTrigger
        asChild
        className="select-none [-webkit-touch-callout:none]"
        onPointerUp={togglePin}
        onContextMenu={(event) => event.preventDefault()}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent
        side={side}
        className="pointer-events-none"
        onPointerDownOutside={() => {
          isPinned.current = false
        }}
      >
        {content}
      </TooltipContent>
    </Tooltip>
  )
}

export {
  HoverOrTapTooltip,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
}
