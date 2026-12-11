---------------------------- MODULE TaskSharing ----------------------------
EXTENDS Naturals, FiniteSets, Sequences

CONSTANTS
    Items,
    MaxTicks,
    MaxQuits,
    MaxSwitches,
    MaxReopens,
    SavesFirst,
    CountsPerJournal,
    UnticksReopened

VARIABLES
    tick,
    plugin,
    saved,
    journal,
    feed,
    open,
    count,
    other,
    target,
    closedBy,
    readTicks,
    lost,
    ticks, quits, switches, reopens

vars == <<tick, plugin, saved, journal, feed, open, count, other, target, closedBy, readTicks, lost, ticks, quits, switches, reopens>>

None == [seq |-> 0, tick |-> 0, acked |-> FALSE]
Fresh == [nextSeq |-> 1, pending |-> {}, event |-> [i \in Items |-> None], done |-> [i \in Items |-> FALSE]]

Init ==
    /\ tick = [i \in Items |-> 0]
    /\ plugin = Fresh /\ saved = Fresh
    /\ journal = {}
    /\ open = Items
    /\ count = [epoch |-> "none", through |-> 0]
    /\ other = 0
    /\ feed = [on |-> TRUE, epoch |-> "none", through |-> 0, open |-> Items]
    /\ target = "sp"
    /\ closedBy = [t \in 1..MaxTicks |-> 0]
    /\ readTicks = {} /\ lost = {}
    /\ ticks = 0 /\ quits = 0 /\ switches = 0 /\ reopens = 0

YouTickInSuperProductivity(i) ==
    /\ ticks < MaxTicks
    /\ tick[i] = 0
    /\ ticks' = ticks + 1
    /\ tick' = [tick EXCEPT ![i] = ticks']
    /\ UNCHANGED <<plugin, saved, journal, feed, open, count, other, target, closedBy, readTicks, lost, quits, switches, reopens>>

Acknowledged(p) ==
    IF feed.epoch # "sp" THEN p
    ELSE [p EXCEPT
            !.pending = {e \in p.pending : e.seq > feed.through},
            !.event = [i \in Items |-> IF p.event[i].seq > 0 /\ p.event[i].seq <= feed.through
                                       THEN [p.event[i] EXCEPT !.acked = TRUE] ELSE p.event[i]]]

Reopened(p, i) == UnticksReopened /\ i \in feed.open /\ tick[i] # 0 /\ p.event[i].seq = 0 /\ p.done[i]
Unticks(p, i) == (i \in feed.open /\ tick[i] # 0 /\ p.event[i].seq > 0 /\ p.event[i].acked) \/ Reopened(p, i)
Retires(p, i) == Unticks(p, i) \/ (p.event[i].acked /\ (i \notin feed.open \/ tick[i] = 0))
Queues(p, i) == i \in feed.open /\ tick[i] # 0 /\ p.event[i].seq = 0 /\ ~Reopened(p, i)
Done(p, i) == IF i \in feed.open THEN tick[i] # 0 /\ ~Unticks(p, i) ELSE tick[i] # 0

RECURSIVE Queue(_, _)
Queue(p, todo) ==
    IF todo = {} THEN p
    ELSE LET i == CHOOSE x \in todo : TRUE
             e == [seq |-> p.nextSeq, item |-> i, tick |-> tick[i]]
         IN Queue([p EXCEPT !.nextSeq = @ + 1,
                            !.pending = @ \cup {e},
                            !.event[i] = [seq |-> e.seq, tick |-> e.tick, acked |-> FALSE]],
                  todo \ {i})

PluginCycle ==
    /\ feed.on
    /\ LET heard == Acknowledged(plugin)
           settled == [heard EXCEPT !.event = [i \in Items |-> IF Retires(heard, i) THEN None ELSE heard.event[i]],
                                    !.done = [i \in Items |-> Done(heard, i)]]
           next == Queue(settled, {i \in Items : Queues(heard, i)})
       IN /\ plugin' = next
          /\ journal' = next.pending
          /\ tick' = [i \in Items |-> IF Unticks(heard, i) THEN 0 ELSE tick[i]]
          /\ lost' = lost \cup {heard.event[i].tick : i \in {x \in Items : heard.event[x].acked /\ heard.event[x].tick \notin readTicks}}
          /\ saved' = IF SavesFirst THEN next ELSE saved
          /\ plugin' # plugin \/ tick' # tick
    /\ UNCHANGED <<feed, open, count, other, target, closedBy, readTicks, ticks, quits, switches, reopens>>

PluginSaves ==
    /\ saved # plugin
    /\ saved' = plugin
    /\ UNCHANGED <<tick, plugin, journal, feed, open, count, other, target, closedBy, readTicks, lost, ticks, quits, switches, reopens>>

SuperProductivityRestarts ==
    /\ quits < MaxQuits
    /\ saved # plugin
    /\ quits' = quits + 1
    /\ plugin' = saved
    /\ UNCHANGED <<tick, saved, journal, feed, open, count, other, target, closedBy, readTicks, lost, ticks, switches, reopens>>

Expects == IF count.epoch = "sp" THEN count.through ELSE IF CountsPerJournal THEN other ELSE 0

InjustAppliesAnEvent ==
    /\ target = "sp"
    /\ \E e \in journal :
        /\ e.seq > Expects
        /\ \A f \in journal : f.seq > Expects => e.seq <= f.seq
        /\ open' = open \ {e.item}
        /\ closedBy' = IF e.item \in open THEN [closedBy EXCEPT ![e.tick] = @ + 1] ELSE closedBy
        /\ readTicks' = readTicks \cup {e.tick}
        /\ count' = [epoch |-> "sp", through |-> e.seq]
        /\ other' = IF count.epoch = "sp" THEN other ELSE count.through
    /\ UNCHANGED <<tick, plugin, saved, journal, feed, target, lost, ticks, quits, switches, reopens>>

Feed == [on |-> TRUE, epoch |-> count.epoch, through |-> count.through, open |-> open]

InjustPublishes ==
    /\ target = "sp"
    /\ feed # Feed
    /\ feed' = Feed
    /\ UNCHANGED <<tick, plugin, saved, journal, open, count, other, target, closedBy, readTicks, lost, ticks, quits, switches, reopens>>

YouReopenInInjust(i) ==
    /\ reopens < MaxReopens
    /\ i \notin open
    /\ reopens' = reopens + 1
    /\ open' = open \cup {i}
    /\ UNCHANGED <<tick, plugin, saved, journal, feed, count, other, target, closedBy, readTicks, lost, ticks, quits, switches>>

YouSwitchToMossyDew ==
    /\ target = "sp"
    /\ switches < MaxSwitches
    /\ switches' = switches + 1
    /\ target' = "mossydew"
    /\ feed' = [Feed EXCEPT !.on = FALSE, !.open = {}]
    /\ UNCHANGED <<tick, plugin, saved, journal, open, count, other, closedBy, readTicks, lost, ticks, quits, reopens>>

InjustAppliesAMossyDewEvent ==
    /\ target = "mossydew"
    /\ count.epoch # "mossydew"
    /\ other' = IF count.epoch = "sp" THEN count.through ELSE other
    /\ count' = [epoch |-> "mossydew", through |-> 1]
    /\ UNCHANGED <<tick, plugin, saved, journal, feed, open, target, closedBy, readTicks, lost, ticks, quits, switches, reopens>>

YouSwitchBack ==
    /\ target = "mossydew"
    /\ target' = "sp"
    /\ feed' = Feed
    /\ UNCHANGED <<tick, plugin, saved, journal, open, count, other, closedBy, readTicks, lost, ticks, quits, switches, reopens>>

Next ==
    \/ \E i \in Items : YouTickInSuperProductivity(i)
    \/ \E i \in Items : YouReopenInInjust(i)
    \/ PluginCycle
    \/ PluginSaves
    \/ SuperProductivityRestarts
    \/ InjustAppliesAnEvent
    \/ InjustPublishes
    \/ YouSwitchToMossyDew
    \/ InjustAppliesAMossyDewEvent
    \/ YouSwitchBack

Spec == Init /\ [][Next]_vars

EachTickAppliesOnce == \A t \in 1..MaxTicks : closedBy[t] <= 1
NoTickIsLost == lost = {}
=============================================================================
