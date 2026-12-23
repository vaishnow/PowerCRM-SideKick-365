import type { TextFieldProps } from '@mui/material';
import { TextField } from '@mui/material';
import AutoNumeric, { type Options } from 'autonumeric';
import { useEffect, useRef } from 'react';
import { formatId } from '../global/common';

export interface HTMLNumericElement
    extends Omit<HTMLInputElement, 'value' | 'name'> {
    value: number | null | '';
    name?: string;
}

export type NumericInputProps = Omit<TextFieldProps, 'onChange'> & {
    value?: number | null;
    onChange?(e: number | null): void;

    numericOptions?: Omit<Options, 'overrideMinMaxLimits'>;
};

let userSeparators: Promise<Options> | undefined;
/** The user's own decimal and thousands separators, read once per page. */
function getUserSeparators() {
    userSeparators ??= (async () => {
        const settings = await Xrm.WebApi.online.retrieveRecord(
            'usersettings',
            formatId(Xrm.Utility.getGlobalContext().userSettings.userId),
            '?$select=decimalsymbol,numberseparator'
        );
        return {
            decimalCharacter: settings.decimalsymbol,
            digitGroupSeparator: settings.numberseparator,
            // The dot key keeps typing a decimal, otherwise 1.5 would silently become 15.
            decimalCharacterAlternative: settings.decimalsymbol === '.' ? null : '.'
        };
    })();
    return userSeparators;
}

const read = (autonumeric: AutoNumeric) => {
    const raw = autonumeric.getNumericString();
    return raw ? Number(raw) : null;
}

function NumericInput(props: NumericInputProps) {
    const { value, onChange, numericOptions, ...inputProps } = props;

    const inputRef = useRef<HTMLInputElement>(null);
    const autonumeric = useRef<AutoNumeric | null>(null);
    const syncing = useRef<boolean>(false);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    useEffect(() => {
        const input = inputRef.current!;
        const an = new AutoNumeric(input, { ...numericOptions, overrideMinMaxLimits: 'invalid' });
        autonumeric.current = an;

        const handleChange = () => {
            if (!syncing.current) onChangeRef.current?.(read(an));
        }
        input.addEventListener('autoNumeric:rawValueModified', handleChange);

        let removed = false;
        // On failure or an unsupported character, the separators of numericOptions stay.
        getUserSeparators().then((separators) => { if (!removed) an.update(separators); }).catch(() => { });

        return () => {
            removed = true;
            input.removeEventListener('autoNumeric:rawValueModified', handleChange);
            an.remove();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const an = autonumeric.current;
        // Nothing to set when the value is the echo of the user's own typing.
        if (!an || read(an) === (value ?? null)) return;
        syncing.current = true;
        an.set(value ?? '');
        syncing.current = false;
    }, [value]);

    const isOutOfRange = value !== null && value !== undefined
        && (value < Number(numericOptions?.minimumValue) || value > Number(numericOptions?.maximumValue));

    return (
        <TextField
            {...inputProps}
            type='text'
            inputRef={inputRef}
            error={isOutOfRange}
        />
    );
}

export default NumericInput;
