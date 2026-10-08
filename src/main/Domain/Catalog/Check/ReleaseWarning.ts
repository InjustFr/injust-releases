export const WarningCode = {
    NotFriday: 'not_friday',
    TypeMismatch: 'type_mismatch',
    DurationsMissing: 'durations_missing',
    NoTracks: 'no_tracks',
    SingleTooClose: 'single_too_close',
    ReleasesTooClose: 'releases_too_close',
    SingleAfterSlot: 'single_after_slot',
    FinalMasterMissing: 'final_master_missing',
    FinalMasterNotFound: 'final_master_not_found',
    OpenStagesAfterRelease: 'open_stages_after_release',
    IsrcToReuse: 'isrc_to_reuse',
    PitchWindowClosed: 'pitch_window_closed',
    UploadTooLate: 'upload_too_late',
} as const;
export type WarningCode = (typeof WarningCode)[keyof typeof WarningCode];

export const WARNING_CODES: readonly WarningCode[] = Object.values(WarningCode);

export const WarningSeverity = {
    Warning: 'warning',
    Info: 'info',
} as const;
export type WarningSeverity = (typeof WarningSeverity)[keyof typeof WarningSeverity];

export type WarningParams = Readonly<Record<string, string | number>>;

export interface ReleaseWarning {
    readonly code: WarningCode;
    readonly severity: WarningSeverity;
    readonly params: WarningParams;
}

export const ReleaseWarnings = {
    warning(code: WarningCode, params: WarningParams = {}): ReleaseWarning {
        return { code, severity: WarningSeverity.Warning, params };
    },

    info(code: WarningCode, params: WarningParams = {}): ReleaseWarning {
        return { code, severity: WarningSeverity.Info, params };
    },
};
